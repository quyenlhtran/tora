# TORA

TORA is a browser-based language workbench for writing structured elementary set-theory proofs.

## Current support

- Set and element declarations
- Goals using nested expressions
- Numbered proof steps with rule applications and conclusions
- References to earlier steps and dependency extraction
- Syntax checking with line-and-column error messages
- Parsed proof and syntax-tree views
- Example programs for intersection and union proofs

TORA currently checks program syntax and structure. It does not verify mathematical correctness.

## Run locally

```bash
npm install
npm start
```

Open [http://localhost:5000](http://localhost:5000).

For development, `npm run dev` uses the same address.

## Production preview

```bash
npm run build
npm run preview
```

The production preview is available at [http://localhost:5000](http://localhost:5000).
