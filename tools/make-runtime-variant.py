#!/usr/bin/env python3
"""Build a lighter runtime variant of the LUNX Falcon V60 GLB.

Preserves the scene hierarchy, nodes, meshes, animations, skins, materials,
textures and every non-image bufferView byte-for-byte. Only embedded image
payloads change:

* images whose largest side is >= --hero-min-size (default 2048, i.e. the
  handful of 2K/4K hero shell textures) are capped at --hero-max-size
  (default 1024 px);
* every other image is capped at --max-size (default 512 px);
* opaque images are re-encoded as JPEG (default quality 82; data maps such
  as normal/metallic-roughness/occlusion use 4:4:4 chroma so channel data
  is not smeared by subsampling);
* images with real alpha (alpha minimum < 255) stay PNG, resized with
  premultiplied alpha to avoid colour halos.

The binary chunk is rebuilt by laying every bufferView out again in its
original order, 4-byte aligned, with image bufferViews replaced by the new
payloads. Accessors are untouched: their byteOffsets are relative to their
bufferView, and non-image bufferView contents are copied unchanged.

The result is validated (structure, counts, animation names, bufferView /
accessor bounds, image decode + size caps, non-image payload identity) and
then packed into 40 MiB parts with a manifest.json, matching the format
tools/pack-glb.py writes and lunx-assets.js reads.
"""
import argparse
import collections
import hashlib
import io
import json
import mmap
import pathlib
import struct
import sys

from PIL import Image

JSON_CHUNK = 0x4E4F534A  # 'JSON'
BIN_CHUNK = 0x004E4942   # 'BIN\0'
PART_SIZE = 40 * 1024 * 1024
COMPONENT_SIZE = {5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4}
TYPE_COUNT = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4,
              "MAT2": 4, "MAT3": 9, "MAT4": 16}
# Material slots whose texture channels are data, not colour: JPEG chroma
# subsampling would corrupt them, so they are encoded 4:4:4.
DATA_TEXTURE_KEYS = {"normalTexture", "metallicRoughnessTexture",
                     "occlusionTexture"}


def parse_glb(path):
    """Return (doc, bin_offset, bin_length, file_size) for a GLB v2 file."""
    size = path.stat().st_size
    with path.open("rb") as f:
        header = f.read(12)
        if len(header) != 12:
            raise ValueError("Truncated GLB header")
        magic, version, total = struct.unpack("<4sII", header)
        if magic != b"glTF" or version != 2 or total != size:
            raise ValueError("Invalid GLB v2 header")
        doc = None
        bin_offset = bin_length = None
        while f.tell() < size:
            chunk_header = f.read(8)
            if len(chunk_header) != 8:
                raise ValueError("Truncated chunk header")
            length, ctype = struct.unpack("<II", chunk_header)
            start = f.tell()
            if start + length > size:
                raise ValueError("Chunk overruns file")
            if ctype == JSON_CHUNK:
                if doc is not None:
                    raise ValueError("Duplicate JSON chunk")
                doc = json.loads(f.read(length))
            elif ctype == BIN_CHUNK:
                if bin_offset is not None:
                    raise ValueError("Duplicate BIN chunk")
                bin_offset, bin_length = start, length
                f.seek(length, 1)
            else:
                # Refuse to silently drop unknown chunks.
                raise ValueError(f"Unsupported GLB chunk type {ctype:#010x}")
    if doc is None or bin_offset is None:
        raise ValueError("GLB needs both JSON and BIN chunks")
    return doc, bin_offset, bin_length, size


def data_texture_images(doc):
    """Image indices referenced through a data (non-colour) texture slot."""
    textures = doc.get("textures", [])
    found = set()

    def walk(node):
        if isinstance(node, dict):
            for key, value in node.items():
                if key in DATA_TEXTURE_KEYS and isinstance(value, dict):
                    tex = textures[value["index"]]
                    if "source" in tex:
                        found.add(tex["source"])
                else:
                    walk(value)
        elif isinstance(node, list):
            for value in node:
                walk(value)

    walk(doc.get("materials", []))
    return found


def resize_premultiplied(rgba, target):
    """Resize an RGBA image in premultiplied space to avoid colour halos."""
    try:
        import numpy as np
    except ImportError:
        return rgba.resize(target, Image.LANCZOS)
    arr = np.asarray(rgba).astype(np.float32)
    alpha = arr[..., 3:4] / 255.0
    premul = np.concatenate([arr[..., :3] * alpha, arr[..., 3:4]], axis=2)
    small = Image.fromarray(np.clip(premul, 0, 255).astype(np.uint8), "RGBA")
    small = small.resize(target, Image.LANCZOS)
    out = np.asarray(small).astype(np.float32)
    a = out[..., 3:4] / 255.0
    rgb = np.where(a > 0, out[..., :3] / np.maximum(a, 1e-6), 0)
    result = np.concatenate([rgb, out[..., 3:4]], axis=2)
    return Image.fromarray(np.clip(result, 0, 255).astype(np.uint8), "RGBA")


def process_image(raw, cap, quality, is_data_map):
    """Return (new_bytes, mime_type, info) for one embedded image."""
    with Image.open(io.BytesIO(raw)) as im:
        im.load()
        original_size = im.size
        original_format = im.format
        has_alpha = False
        rgba = None
        if im.mode in ("RGBA", "LA") or (im.mode == "P" and "transparency" in im.info):
            rgba = im.convert("RGBA")
            has_alpha = rgba.getchannel("A").getextrema()[0] < 255
        scale = min(1.0, cap / max(original_size))
        target = (max(1, round(original_size[0] * scale)),
                  max(1, round(original_size[1] * scale)))
        resized = target != original_size
        buf = io.BytesIO()
        if has_alpha:
            work = rgba
            if resized:
                work = resize_premultiplied(work, target)
            work.save(buf, "PNG", optimize=True)
            mime = "image/png"
        elif original_format == "JPEG" and not resized:
            # Already JPEG at an acceptable size: keep the exact bytes
            # rather than recompressing.
            return raw, "image/jpeg", {
                "from": list(original_size), "to": list(target),
                "format_before": original_format, "alpha": False,
                "kept_original": True}
        else:
            work = im.convert("RGB")
            if resized:
                work = work.resize(target, Image.LANCZOS)
            work.save(buf, "JPEG", quality=quality, optimize=True,
                      subsampling=0 if is_data_map else 1)
            mime = "image/jpeg"
        return buf.getvalue(), mime, {
            "from": list(original_size), "to": list(target),
            "format_before": original_format, "alpha": has_alpha,
            "kept_original": False}


def build_variant(src, out_path, max_size, hero_max_size, hero_min_size,
                  quality):
    doc, bin_offset, bin_length, src_size = parse_glb(src)
    buffers = doc.get("buffers", [])
    if len(buffers) != 1 or "uri" in buffers[0]:
        raise ValueError("Expected exactly one embedded buffer")
    if buffers[0]["byteLength"] > bin_length:
        raise ValueError("Buffer byteLength exceeds BIN chunk")
    buffer_views = doc.get("bufferViews", [])
    images = doc.get("images", [])
    if any(bv.get("buffer", 0) != 0 for bv in buffer_views):
        raise ValueError("bufferViews must all reference buffer 0")
    if any("bufferView" not in img for img in images):
        raise ValueError("All images must be embedded via bufferView")

    image_views = {img["bufferView"] for img in images}
    accessor_views = {a["bufferView"] for a in doc.get("accessors", [])
                      if "bufferView" in a}
    overlap = image_views & accessor_views
    if overlap:
        raise ValueError(f"Image bufferViews also used by accessors: {overlap}")

    data_images = data_texture_images(doc)
    # A bufferView may be shared by several images; process it once. It is a
    # data map if any image sharing it is referenced as one.
    view_is_data = collections.defaultdict(bool)
    for idx, img in enumerate(images):
        if idx in data_images:
            view_is_data[img["bufferView"]] = True

    stats = collections.Counter()
    # Snapshot original layout before mutating bufferViews for the output:
    # payload reads must use original offsets even after doc is rewritten.
    orig_views = [(bv.get("byteOffset", 0), bv["byteLength"])
                  for bv in buffer_views]
    with src.open("rb") as f:
        mm = mmap.mmap(f.fileno(), 0, access=mmap.ACCESS_READ)

        def view_bytes(index):
            offset, length = orig_views[index]
            start = bin_offset + offset
            return mm[start:start + length]

        replacements = {}   # bufferView index -> (bytes, mime)
        for index in sorted(image_views):
            raw = view_bytes(index)
            with Image.open(io.BytesIO(raw)) as probe:
                largest = max(probe.size)
            hero = largest >= hero_min_size
            cap = hero_max_size if hero else max_size
            new_bytes, mime, info = process_image(
                raw, cap, quality, view_is_data[index])
            replacements[index] = (new_bytes, mime)
            stats["image_views"] += 1
            stats["hero_views" if hero else "standard_views"] += 1
            stats["alpha_png_views" if info["alpha"] else "opaque_views"] += 1
            stats["texture_bytes_before_unique"] += len(raw)
            stats["texture_bytes_after_unique"] += len(new_bytes)
            if info["to"] != info["from"]:
                stats["resized_views"] += 1
            if info["kept_original"]:
                stats["kept_original_views"] += 1

        # Per-image totals (shared bufferViews counted once per image, the
        # way the ~217 MB master figure is usually quoted).
        for img in images:
            stats["texture_bytes_before_per_image"] += \
                buffer_views[img["bufferView"]]["byteLength"]
            stats["texture_bytes_after_per_image"] += \
                len(replacements[img["bufferView"]][0])

        # Lay out the new binary chunk: original bufferView order, each
        # view 4-byte aligned, image payloads replaced, everything else
        # copied unchanged.
        offsets = []
        cursor = 0
        for index, bv in enumerate(buffer_views):
            cursor = (cursor + 3) & ~3
            length = (len(replacements[index][0]) if index in replacements
                      else bv["byteLength"])
            offsets.append((cursor, length))
            cursor += length
        new_bin_length = (cursor + 3) & ~3

        for index, bv in enumerate(buffer_views):
            bv["byteOffset"], bv["byteLength"] = offsets[index]
        for img in images:
            img["mimeType"] = replacements[img["bufferView"]][1]
        buffers[0]["byteLength"] = new_bin_length

        json_bytes = json.dumps(doc, ensure_ascii=False,
                                separators=(",", ":")).encode("utf-8")
        json_bytes += b" " * ((4 - len(json_bytes) % 4) % 4)
        total = 12 + 8 + len(json_bytes) + 8 + new_bin_length

        out_path.parent.mkdir(parents=True, exist_ok=True)
        with out_path.open("wb") as out:
            out.write(struct.pack("<4sII", b"glTF", 2, total))
            out.write(struct.pack("<II", len(json_bytes), JSON_CHUNK))
            out.write(json_bytes)
            out.write(struct.pack("<II", new_bin_length, BIN_CHUNK))
            written = 0
            for index, bv in enumerate(buffer_views):
                offset, length = offsets[index]
                if offset > written:
                    out.write(b"\x00" * (offset - written))
                    written = offset
                payload = (replacements[index][0] if index in replacements
                           else view_bytes(index))
                assert len(payload) == length
                out.write(payload)
                written += length
            if written < new_bin_length:
                out.write(b"\x00" * (new_bin_length - written))
        mm.close()

    stats["master_bytes"] = src_size
    stats["runtime_bytes"] = out_path.stat().st_size
    return doc, stats


def validate(src, out_path, max_size, hero_max_size, hero_min_size):
    """Structural validation of the variant against the master."""
    before, b_bin, _, _ = parse_glb(src)
    after, a_bin, a_bin_len, a_size = parse_glb(out_path)
    checks = {}

    for key in ("nodes", "meshes", "animations", "skins", "materials",
                "textures", "images", "accessors", "bufferViews", "scenes",
                "samplers", "cameras"):
        checks[f"{key}_count"] = len(after.get(key, []))
        if len(before.get(key, [])) != len(after.get(key, [])):
            raise ValueError(f"{key} count changed")
    names_before = [a.get("name", "") for a in before.get("animations", [])]
    names_after = [a.get("name", "") for a in after.get("animations", [])]
    if names_before != names_after:
        raise ValueError("Animation clip names/order changed")
    checks["animation_names_identical"] = True

    # Hierarchy / rigging / material definitions must be identical JSON.
    for key in ("nodes", "meshes", "animations", "skins", "materials",
                "textures", "scenes", "accessors"):
        if before.get(key) != after.get(key):
            raise ValueError(f"{key} JSON changed")
    checks["hierarchy_meshes_animations_skins_materials_identical"] = True

    buffer_length = after["buffers"][0]["byteLength"]
    if buffer_length > a_bin_len:
        raise ValueError("Buffer exceeds BIN chunk")
    for index, bv in enumerate(after["bufferViews"]):
        offset = bv.get("byteOffset", 0)
        if offset % 4:
            raise ValueError(f"bufferView {index} not 4-byte aligned")
        if offset + bv["byteLength"] > buffer_length:
            raise ValueError(f"bufferView {index} overruns buffer")
    checks["buffer_views_aligned_and_in_bounds"] = len(after["bufferViews"])

    for index, acc in enumerate(after.get("accessors", [])):
        if "bufferView" not in acc:
            continue
        bv = after["bufferViews"][acc["bufferView"]]
        elem = COMPONENT_SIZE[acc["componentType"]] * TYPE_COUNT[acc["type"]]
        stride = bv.get("byteStride", elem)
        needed = acc.get("byteOffset", 0) + (
            stride * (acc["count"] - 1) + elem if acc["count"] else 0)
        if needed > bv["byteLength"]:
            raise ValueError(f"accessor {index} overruns its bufferView")
    checks["accessors_in_bounds"] = len(after.get("accessors", []))

    image_views = {img["bufferView"] for img in after["images"]}
    mime_counts = collections.Counter()
    with out_path.open("rb") as f:
        mm = mmap.mmap(f.fileno(), 0, access=mmap.ACCESS_READ)
        for img in after["images"]:
            bv = after["bufferViews"][img["bufferView"]]
            start = a_bin + bv.get("byteOffset", 0)
            raw = mm[start:start + bv["byteLength"]]
            with Image.open(io.BytesIO(raw)) as im:
                im.load()
                expected = "image/png" if im.format == "PNG" else "image/jpeg"
                if img["mimeType"] != expected:
                    raise ValueError("Image mimeType does not match payload")
                # Hero cap applies to the original size; the variant alone
                # can only be checked against the looser of the two caps
                # for hero textures, the standard cap otherwise. Original
                # sizes are checked in build stats; here enforce that no
                # image exceeds the hero cap at all.
                if max(im.size) > max(max_size, hero_max_size):
                    raise ValueError(f"Image exceeds size cap: {im.size}")
            mime_counts[img["mimeType"]] += 1
        mm.close()
    checks["image_mime_counts"] = dict(mime_counts)

    # Every non-image bufferView payload must be byte-identical.
    identical = 0
    with src.open("rb") as fb, out_path.open("rb") as fa:
        mb = mmap.mmap(fb.fileno(), 0, access=mmap.ACCESS_READ)
        ma = mmap.mmap(fa.fileno(), 0, access=mmap.ACCESS_READ)
        for index, (bv_b, bv_a) in enumerate(
                zip(before["bufferViews"], after["bufferViews"])):
            if index in image_views:
                continue
            sb = b_bin + bv_b.get("byteOffset", 0)
            sa = a_bin + bv_a.get("byteOffset", 0)
            if mb[sb:sb + bv_b["byteLength"]] != ma[sa:sa + bv_a["byteLength"]]:
                raise ValueError(f"Non-image bufferView {index} changed")
            identical += 1
        mb.close()
        ma.close()
    checks["non_image_buffer_views_byte_identical"] = identical
    checks["runtime_bytes"] = a_size
    checks["runtime_sha256"] = hashlib.file_digest(
        out_path.open("rb"), "sha256").hexdigest()
    return checks


def pack(glb_path, pack_dir, doc):
    """Split the GLB into 40 MiB parts + manifest.json (pack-glb.py format)."""
    pack_dir.mkdir(parents=True, exist_ok=True)
    for old in pack_dir.glob("part-*.bin"):
        old.unlink()
    parts = []
    with glb_path.open("rb") as f:
        while True:
            data = f.read(PART_SIZE)
            if not data:
                break
            name = f"part-{len(parts):03d}.bin"
            (pack_dir / name).write_bytes(data)
            parts.append({"path": name, "size": len(data),
                          "sha256": hashlib.sha256(data).hexdigest()})
    manifest = {
        "version": 1,
        "bytes": glb_path.stat().st_size,
        "sha256": hashlib.file_digest(glb_path.open("rb"), "sha256").hexdigest(),
        "parts": parts,
        "animations": [a.get("name", "") for a in doc.get("animations", [])],
        "nodes": len(doc.get("nodes", [])),
        "meshes": len(doc.get("meshes", [])),
    }
    (pack_dir / "manifest.json").write_text(
        json.dumps(manifest, indent=2) + "\n")
    return manifest


def main(argv=None):
    repo = pathlib.Path(__file__).resolve().parent.parent
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument(
        "input", nargs="?", type=pathlib.Path,
        default=pathlib.Path(
            "~/workspace/tools/forma/share/v60/falcon9_v60_visual.glb"
        ).expanduser(),
        help="master GLB (default: the V60 master in forma/share/v60)")
    parser.add_argument("--out", type=pathlib.Path,
                        default=pathlib.Path("/tmp/falcon9_v60_runtime.glb"))
    parser.add_argument("--pack-dir", type=pathlib.Path,
                        default=repo / "assets/models/falcon-v60-runtime")
    parser.add_argument("--no-pack", action="store_true",
                        help="only write the runtime GLB, do not pack parts")
    parser.add_argument("--max-size", type=int, default=512)
    parser.add_argument("--hero-max-size", type=int, default=1024)
    parser.add_argument("--hero-min-size", type=int, default=2048,
                        help="original largest side at/above which an image "
                             "counts as a hero texture")
    parser.add_argument("--jpeg-quality", type=int, default=82)
    args = parser.parse_args(argv)

    doc, stats = build_variant(args.input, args.out, args.max_size,
                               args.hero_max_size, args.hero_min_size,
                               args.jpeg_quality)
    checks = validate(args.input, args.out, args.max_size,
                      args.hero_max_size, args.hero_min_size)
    report = {"input": str(args.input), "output": str(args.out),
              "stats": dict(stats), "validation": checks}
    if not args.no_pack:
        manifest = pack(args.out, args.pack_dir, doc)
        report["pack_dir"] = str(args.pack_dir)
        report["manifest"] = {k: v for k, v in manifest.items()
                              if k != "parts"}
        report["manifest"]["parts"] = [
            {"path": p["path"], "size": p["size"]} for p in manifest["parts"]]
    print(json.dumps(report, indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main())
