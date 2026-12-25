# Valley Smash 2 level editor

`index.html` is the editor; `playable.html` is the game copy that its Play button opens. Both are built files: do not
edit them here.

The source is in the owner's workspace brain, `01-projects/hm-leveldesign-tool/docs/ui/vs2-editor-from-vs1/`. It is made
from this repo's Valley Smash editor (`../valley-smash-level-editor/index.html`), so rebuild it after that one changes:

1. `node make.mjs` in the source folder; it writes both files to `build/vs2-editor-from-vs1/`.
2. `node clicks.mjs <screenshot folder>` runs the click-through checks.
3. Copy the two files here, then commit.
