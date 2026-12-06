# Compressible CFD boundary

Universe's live GPU/CPU pressure solver remains a visual incompressible volume simulation. It does not become engineering-grade CFD by passing a divergence test.

The separate OpenFOAM workflow executes the open-source rhoCentralFoam compressible shock-capturing solver on its standard shock tube and validates pressure against an independent exact ideal-gas Riemann solution. The resulting JSON contains both numerical and analytic pressure fields and the measured error. This provides a reproducible starting benchmark, not validation of Falcon exhaust.

A credible launch-site CFD campaign still requires verified vehicle geometry, boundary conditions, exhaust composition and temperature, mesh convergence, turbulence closure, conjugate heat transfer, multi-phase water/steam, experimental comparison, and separate offline cases. Field data should be cached for visualization; do not run full CFD on phones or misrepresent visual particle densities as engineering measurements.

Source: https://doc.openfoam.com/2312/tools/processing/solvers/rtm/compressible/rhoCentralFoam/
