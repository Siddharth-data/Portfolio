# Portfolio
A collection of all my projects

## Orders demo

Serve this directory over HTTP on localhost or HTTPS. Quick mode runs rule-based checks over the synthetic fixtures from orders-ai-agent/demo.py. Optional Qwen3 mode chooses a tool on the visitor’s device. Results come from the same local checks. No credentials or backend required.

engine.js is a lazy-loaded WebLLM bundle. To rebuild in a temporary npm directory, install @mlc-ai/web-llm@0.2.89 and esbuild, then run:

    echo 'export {CreateMLCEngine} from "@mlc-ai/web-llm"' > entry.js
    npx esbuild entry.js --bundle --format=esm --minify --outfile=engine.js

Copy engine.js and the WebLLM license into the site root. Model files are downloaded on demand by WebLLM.
