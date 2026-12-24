# 120fps is a release gate

99% of frames must take no more than 8.33 ms on an M-series MacBook with a full village. This rules out shadow maps, post-processing and per-object draw calls, so props are instanced by kind and shadows are props flattened onto the ground.

GitHub's standard runners have no graphics card, so the timing test runs on the MacBook before a release. Every push is instead checked against fixed limits on draw calls, triangles and download size.
