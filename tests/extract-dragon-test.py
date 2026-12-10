"""Small deterministic test for lossless Dragon subset extraction."""
import importlib.util, pathlib, unittest
spec=importlib.util.spec_from_file_location("extract_dragon",pathlib.Path(__file__).resolve().parents[1]/"tools/extract-dragon.py")
mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod)
class Extraction(unittest.TestCase):
    def test_geometry_texture_camera_animation(self):
        binary=bytes(range(96))
        doc={
            "asset":{"version":"2.0"},"scene":0,"scenes":[{"nodes":[0]}],
            "nodes":[{"name":"Root","children":[1,2]},{"name":"V26_Booster_visual_ROOT","mesh":0},{"name":"V26_Upper_stack_visual_ROOT","children":[3,4,5,6]},{"name":"Second_Stage","mesh":0},{"name":"Falcon9Crew_DragonExterior","mesh":1},{"name":"DragonCabin_Interior","children":[7]},{"name":"Side_hatch","mesh":1},{"name":"PilotCamera","camera":0}],
            "meshes":[{"primitives":[{"attributes":{"POSITION":0}}]},{"primitives":[{"attributes":{"POSITION":1},"material":0}]}],
            "accessors":[{"bufferView":0,"componentType":5126,"count":1,"type":"VEC3"},{"bufferView":1,"componentType":5126,"count":1,"type":"VEC3"},{"bufferView":2,"componentType":5126,"count":1,"type":"SCALAR"},{"bufferView":3,"componentType":5126,"count":1,"type":"VEC3"}],
            "bufferViews":[{"buffer":0,"byteOffset":i*16,"byteLength":16} for i in range(5)],
            "buffers":[{"byteLength":len(binary)}],
            "materials":[{"pbrMetallicRoughness":{"baseColorTexture":{"index":0}}}],
            "textures":[{"source":0}],"images":[{"bufferView":4,"mimeType":"image/png"}],
            "cameras":[{"type":"perspective","perspective":{"yfov":0.8,"znear":0.1}}],
            "animations":[{"name":name,"samplers":[{"input":2,"output":3}],"channels":[{"sampler":0,"target":{"node":6,"path":"translation"}},{"sampler":0,"target":{"node":1,"path":"translation"}}]} for name in ("V26_Dragon_hatch_open_close","V26_Dragon_nose_cone_open","V26_Parachute_compartment_and_deployment")]
        }
        out,data=mod.extract(doc,memoryview(binary))
        names=[n["name"] for n in out["nodes"]]
        self.assertNotIn("Second_Stage",names)
        self.assertNotIn("V26_Booster_visual_ROOT",names)
        self.assertEqual(out["cameras"],doc["cameras"])
        self.assertEqual(out["nodes"][names.index("PilotCamera")]["camera"],0)
        for anim in out["animations"]:
            self.assertEqual(len(anim["channels"]),1)
            self.assertEqual(anim["channels"][0]["target"]["node"],names.index("Side_hatch"))
        self.assertEqual(len(out["meshes"]),1)
        for view in out["bufferViews"]:
            start=view["byteOffset"]
            self.assertIn(bytes(data[start:start+view["byteLength"]]),[binary[i:i+16] for i in (16,32,48,64)])
        self.assertEqual(len(out["bufferViews"]),4)
if __name__=="__main__":unittest.main()
