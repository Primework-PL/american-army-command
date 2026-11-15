// Runs a Python test with the platform's interpreter (npm test): python3 on Linux / macOS, python on Windows
import {spawnSync} from 'node:child_process';
const r=spawnSync(process.platform==='win32'?'python':'python3',['-X','utf8',...process.argv.slice(2)],{stdio:'inherit'});
process.exit(r.status??1);
