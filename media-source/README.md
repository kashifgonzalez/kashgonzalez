# media-source: original photos and videos

Put originals here, then run `npm run media`. Full guide: `../MEDIA.md`.

```
projects/<project-id>/cover.jpg              landscape 4:3 still for cards
projects/<project-id>/reel-01.mp4            9:16 reel (H.264 MP4)
projects/<project-id>/reel-01-poster.jpg     its cover image (same frame size)
projects/<project-id>/reel-01-preview.mp4    optional 6–10 s muted loop, 720×1280
projects/<project-id>/photo-01.jpg           any orientation
about/portrait.jpg  about/portrait-square.jpg  about/candid-01.jpg  about/bts-01.jpg
services/<service-name>.jpg | .mp4 (+ -poster.jpg)
```

Names: lowercase, dashes, two-digit numbers. `-poster` and `-preview` attach to the
video with the same name. These files are not committed to git.
