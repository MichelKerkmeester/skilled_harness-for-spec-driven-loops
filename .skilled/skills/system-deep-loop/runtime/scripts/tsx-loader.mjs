// ───────────────────────────────────────────────────────────────────
// MODULE: Deep Loop tsx Loader
// ───────────────────────────────────────────────────────────────────

// The --import target of every tsx re-exec. It loads tsx with this runtime's own
// tsconfig, so a tsconfig in the working directory cannot redirect an import.
//
// The ES module hook takes the path as an option, not from the environment. Node
// versions that run hooks on their own thread copy the environment when that thread
// starts, and a hook registered earlier can have started it before a variable is set.
import { register } from 'tsx/esm/api';

import bootstrap from './runtime-bootstrap.cjs';

register({ tsconfig: bootstrap.TSX_TSCONFIG });
bootstrap.registerTsx();
