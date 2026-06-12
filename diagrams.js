/* =========================================================
   Diagram rendering: AFDs, parse trees, Conway diagram, LL1 trace,
   and the dynamic syntax tree for the interactive simulator.
   ========================================================= */

const NS = "http://www.w3.org/2000/svg";

function svgEl(tag, attrs = {}) {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  return el;
}

function addArrowMarker(svg) {
  const defs = svgEl("defs");
  const marker = svgEl("marker", {
    id: "arrow", viewBox: "0 0 10 10", refX: "8", refY: "5",
    markerWidth: "6", markerHeight: "6", orient: "auto-start-reverse"
  });
  const path = svgEl("path", { d: "M0,0 L10,5 L0,10 z", fill: "var(--muted)" });
  marker.appendChild(path);
  defs.appendChild(marker);
  svg.appendChild(defs);
}

function drawState(svg, cx, cy, label, isFinal = false, r = 22) {
  if (isFinal) {
    svg.appendChild(svgEl("circle", { cx, cy, r: r + 5, class: "state final", fill: "none" }));
  }
  svg.appendChild(svgEl("circle", { cx, cy, r, class: "state" }));
  const t = svgEl("text", { x: cx, y: cy, class: "state-label" });
  t.textContent = label;
  svg.appendChild(t);
}

function drawEdge(svg, x1, y1, x2, y2, label, curve = 0) {
  let d;
  if (curve === 0) {
    d = `M${x1},${y1} L${x2},${y2}`;
  } else {
    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2 - curve;
    d = `M${x1},${y1} Q${mx},${my} ${x2},${y2}`;
  }
  svg.appendChild(svgEl("path", { d, class: "edge" }));
  if (label) {
    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2 - (curve ? curve * 0.6 : 12);
    const t = svgEl("text", { x: mx, y: my, class: "edge-label" });
    t.textContent = label;
    svg.appendChild(t);
  }
}

function drawSelfLoop(svg, cx, cy, r, label) {
  const d = `M${cx - r*0.7},${cy - r*0.8} C${cx - r*1.6},${cy - r*2.2} ${cx + r*1.6},${cy - r*2.2} ${cx + r*0.7},${cy - r*0.8}`;
  svg.appendChild(svgEl("path", { d, class: "edge" }));
  const t = svgEl("text", { x: cx, y: cy - r*2.3, class: "edge-label" });
  t.textContent = label;
  svg.appendChild(t);
}

/* ---------------- AFD: Identificador ---------------- */
function drawAfdId() {
  const svg = document.getElementById("svg-id");
  addArrowMarker(svg);
  drawEdge(svg, 20, 70, 58, 70, "start");
  drawState(svg, 80, 70, "q0");
  drawState(svg, 220, 70, "q1", true);
  drawEdge(svg, 102, 70, 198, 70, "letra | _");
  drawSelfLoop(svg, 220, 70, 22, "letra | dígito | _");
  // explanation text
  const t = svgEl("text", { x: 320, y: 70, class: "edge-label" });
  t.setAttribute("text-anchor","start");
  t.textContent = "q1 = aceptación";
  svg.appendChild(t);
}

/* ---------------- AFD: Número ---------------- */
function drawAfdNum() {
  const svg = document.getElementById("svg-num");
  addArrowMarker(svg);
  drawEdge(svg, 20, 70, 58, 70, "start");
  drawState(svg, 80, 70, "q0");
  drawState(svg, 220, 70, "q1", true);
  drawState(svg, 360, 70, "q2");
  drawState(svg, 440, 130, "q3", true);
  drawEdge(svg, 102, 70, 198, 70, "dígito");
  drawSelfLoop(svg, 220, 70, 22, "dígito");
  drawEdge(svg, 242, 70, 338, 70, ".");
  drawEdge(svg, 378, 84, 426, 118, "dígito");
  drawSelfLoop(svg, 440, 130, 22, "dígito");
}

/* ---------------- AFD: Cadena ---------------- */
function drawAfdStr() {
  const svg = document.getElementById("svg-str");
  addArrowMarker(svg);
  drawEdge(svg, 20, 70, 58, 70, "start");
  drawState(svg, 80, 70, "q0");
  drawState(svg, 220, 70, "q1");
  drawState(svg, 380, 70, "q2", true);
  drawEdge(svg, 102, 70, 198, 70, '"');
  drawSelfLoop(svg, 220, 70, 22, "cualquier carácter ≠ \"");
  drawEdge(svg, 242, 70, 358, 70, '"');
  const t = svgEl("text", { x: 60, y: 140, class: "edge-label" });
  t.setAttribute("text-anchor","start");
  t.textContent = 'q1 acumula caracteres hasta la comilla de cierre; q2 = cadena aceptada';
  svg.appendChild(t);
}

/* ---------------- AFD: Operadores relacionales ---------------- */
function drawAfdOp() {
  const svg = document.getElementById("svg-op");
  addArrowMarker(svg);
  drawEdge(svg, 20, 110, 58, 110, "start");
  drawState(svg, 80, 110, "q0");
  drawState(svg, 250, 40, "q1", true);   // after =
  drawState(svg, 250, 110, "q2", true);  // after < or >
  drawState(svg, 420, 40, "q3", true);   // ==
  drawState(svg, 420, 110, "q4", true);  // <= or >=
  drawState(svg, 250, 190, "q5", true);  // !

  drawEdge(svg, 100, 95, 230, 50, "=");
  drawEdge(svg, 100, 110, 230, 110, "< | >");
  drawEdge(svg, 100, 125, 230, 180, "!");
  drawEdge(svg, 272, 40, 398, 40, "=");
  drawEdge(svg, 272, 115, 398, 110, "=");
  drawEdge(svg, 272, 195, 398, 110, "=  →  q4 (!=)");

  const labels = [
    ["q1", "=  (asignación)"],
    ["q3", "== (igualdad)"],
    ["q2", "<  ó  >"],
    ["q4", "<= , >= , !="],
    ["q5", "!  (requiere =)"]
  ];
  labels.forEach((pair, idx) => {
    const t = svgEl("text", { x: 20, y: 215 + idx*0, class: "edge-label" });
  });
  const note = svgEl("text", { x: 20, y: 195, class: "edge-label" });
  note.setAttribute("text-anchor","start");
  note.textContent = "Todos los estados sombreados (q1,q2,q3,q4,q5) son de aceptación";
  svg.appendChild(note);
}

/* ---------------- Discriminator machine ---------------- */
function drawDiscriminator() {
  const svg = document.getElementById("svg-discriminador");
  addArrowMarker(svg);

  drawState(svg, 60, 200, "S0");
  const branches = [
    { label: "letra | _", target: "ID/PR", x: 260, y: 50 },
    { label: "dígito", target: "NUM", x: 260, y: 130 },
    { label: '" ó \'', target: "STR", x: 260, y: 200 },
    { label: "operador", target: "OP", x: 260, y: 270 },
    { label: "( ) [ ] : ,", target: "DEL", x: 260, y: 340 },
    { label: "#", target: "COM", x: 260, y: 380 },
  ];
  branches.forEach(b => {
    drawEdge(svg, 82, 200, 230, b.y, b.label, (200-b.y)*0.0 + (200-b.y!==0?20:0));
    drawState(svg, 260, b.y, b.target, false, 26);
  });

  // ID/PR -> decide keyword vs identifier
  drawState(svg, 480, 50, "¿palabra\nreservada?", false, 30);
  drawEdge(svg, 286, 50, 450, 50, "[a-zA-Z0-9_]*");
  drawState(svg, 700, 20, "KEYWORD", true, 30);
  drawState(svg, 700, 80, "ID", true, 30);
  drawEdge(svg, 510, 40, 670, 22, "sí");
  drawEdge(svg, 510, 60, 670, 78, "no");

  drawState(svg, 480, 130, "NUM", true, 28);
  drawEdge(svg, 286, 130, 452, 130, "dígito* (.dígito+)?");

  drawState(svg, 480, 200, "STR", true, 28);
  drawEdge(svg, 286, 200, 452, 200, 'hasta comilla de cierre');

  drawState(svg, 480, 270, "OP", true, 28);
  drawEdge(svg, 286, 270, 452, 270, "maximal munch (2→1 char)");

  drawState(svg, 480, 340, "DEL", true, 28);
  drawEdge(svg, 286, 340, 452, 340, "carácter único");

  drawState(svg, 480, 380, "COMENTARIO\n(descartado)", true, 30);
  drawEdge(svg, 286, 380, 450, 380, "hasta \\n");

  const title = svgEl("text", { x: 20, y: 30, class: "edge-label" });
  title.setAttribute("text-anchor","start");
  title.textContent = "S0 = estado inicial; se examina el primer carácter para decidir la rama (AFD) a aplicar";
  svg.appendChild(title);
}

/* fix multi-line text in circles (tspans) */
function fixMultilineLabels(svgId) {
  const svg = document.getElementById(svgId);
  svg.querySelectorAll(".state-label").forEach(t => {
    const text = t.textContent;
    if (text.includes("\n")) {
      const parts = text.split("\n");
      t.textContent = "";
      parts.forEach((p, i) => {
        const tspan = svgEl("tspan", { x: t.getAttribute("x"), dy: i === 0 ? (-(parts.length-1)*6) : 12 });
        tspan.textContent = p;
        t.appendChild(tspan);
      });
    }
  });
}

/* ---------------- Static parse trees ---------------- */

// generic tree layout renderer for a simple node format {label, children:[...]}
function renderTreeSvg(svgId, root) {
  const svg = document.getElementById(svgId);
  svg.innerHTML = "";

  // compute layout
  const levels = [];
  function assign(node, depth) {
    if (!levels[depth]) levels[depth] = [];
    node._depth = depth;
    node._index = levels[depth].length;
    levels[depth].push(node);
    (node.children || []).forEach(c => assign(c, depth + 1));
  }
  assign(root, 0);

  const vb = svg.viewBox.baseVal;
  const W = vb && vb.width ? vb.width : 480;
  const H = vb && vb.height ? vb.height : 260;
  const levelHeight = H / (levels.length + 0.5);

  function positionSubtree(node) {
    if (!node.children || node.children.length === 0) {
      return { width: 90, node };
    }
    let totalWidth = 0;
    const childLayouts = node.children.map(c => positionSubtree(c));
    childLayouts.forEach(cl => totalWidth += cl.width);
    return { width: Math.max(90, totalWidth), node, childLayouts };
  }

  const layout = positionSubtree(root);

  function place(node, layoutNode, xStart, xEnd, depth) {
    const cx = (xStart + xEnd) / 2;
    const cy = 30 + depth * levelHeight;
    node._x = cx; node._y = cy;
    if (layoutNode.childLayouts) {
      let x = xStart;
      node.children.forEach((c, i) => {
        const cl = layoutNode.childLayouts[i];
        const ratio = cl.width / layoutNode.width;
        const span = (xEnd - xStart) * ratio;
        place(c, cl, x, x + span, depth + 1);
        x += span;
      });
    }
  }
  place(root, layout, 10, W - 10, 0);

  // draw edges first
  function drawEdges(node) {
    (node.children || []).forEach(c => {
      svg.appendChild(svgEl("line", {
        x1: node._x, y1: node._y + 14, x2: c._x, y2: c._y - 14, class: "tree-edge"
      }));
      drawEdges(c);
    });
  }
  drawEdges(root);

  // draw nodes
  function drawNodes(node) {
    const isTerm = !node.children || node.children.length === 0;
    const g = svgEl("g", { class: "tree-node" + (isTerm ? " term" : "") });
    const w = Math.max(40, node.label.length * 8 + 16);
    g.appendChild(svgEl("rect", { x: node._x - w/2, y: node._y - 12, width: w, height: 24, rx: 5 }));
    const t = svgEl("text", { x: node._x, y: node._y });
    t.textContent = node.label;
    g.appendChild(t);
    svg.appendChild(g);
    (node.children || []).forEach(drawNodes);
  }
  drawNodes(root);
}

function buildTreeAssign() {
  // y = (x + 3) * 2
  return {
    label: "asignación", children: [
      { label: "ID(y)" },
      { label: "=" },
      { label: "term", children: [
        { label: "factor(parens)", children: [
          { label: "(" },
          { label: "suma", children: [
            { label: "ID(x)" }, { label: "+" }, { label: "NUM(3)" }
          ]},
          { label: ")" }
        ]},
        { label: "*" },
        { label: "NUM(2)" }
      ]}
    ]
  };
}

function buildTreeIf() {
  return {
    label: "if_stmt", children: [
      { label: "if" },
      { label: "comp", children: [{ label: "ID(y)" }, { label: ">" }, { label: "NUM(10)" }] },
      { label: ":" },
      { label: "bloque", children: [
        { label: "llamada", children: [{ label: "ID(print)" }, { label: "(" }, { label: "args→ID(y)" }, { label: ")" }] }
      ]},
      { label: "else", children: [
        { label: ":" },
        { label: "bloque", children: [
          { label: "asignación", children: [
            { label: "ID(y)" }, { label: "=" },
            { label: "suma", children: [{ label: "ID(y)" }, { label: "-" }, { label: "NUM(1)" }] }
          ]}
        ]}
      ]}
    ]
  };
}

function buildTreeWhile() {
  return {
    label: "while_stmt", children: [
      { label: "while" },
      { label: "comp", children: [{ label: "ID(x)" }, { label: ">" }, { label: "NUM(0)" }] },
      { label: ":" },
      { label: "bloque", children: [
        { label: "asignación", children: [
          { label: "ID(x)" }, { label: "=" },
          { label: "suma", children: [{ label: "ID(x)" }, { label: "-" }, { label: "NUM(1)" }] }
        ]}
      ]}
    ]
  };
}

function buildTreeFunc() {
  return {
    label: "funcdef", children: [
      { label: "def" },
      { label: "ID(suma)" },
      { label: "(" },
      { label: "params", children: [{ label: "ID(a)" }, { label: "ID(b)" }] },
      { label: ")" },
      { label: ":" },
      { label: "bloque", children: [
        { label: "return_stmt", children: [
          { label: "return" },
          { label: "suma", children: [{ label: "ID(a)" }, { label: "+" }, { label: "ID(b)" }] }
        ]}
      ]}
    ]
  };
}

/* ---------------- Conway diagram ---------------- */
function drawConway() {
  const svg = document.getElementById("conway");
  addArrowMarker(svg);

  // SENTENCIA diagram - top half
  const title1 = svgEl("text", { x: 20, y: 24, class: "edge-label" });
  title1.setAttribute("text-anchor","start");
  title1.textContent = "⟨sentencia⟩";
  svg.appendChild(title1);

  drawState(svg, 40, 70, "•", false, 8);
  const opts = [
    { label: "ID = ⟨expr⟩", y: 40 },
    { label: "if ⟨expr⟩ : bloque [elif...] [else...]", y: 80 },
    { label: "while ⟨expr⟩ : bloque", y: 120 },
    { label: "for ID in ⟨expr⟩ : bloque", y: 160 },
    { label: "def ID ( params ) : bloque", y: 200 },
    { label: "return ⟨expr⟩", y: 240 },
    { label: "print ( args )", y: 280 },
  ];
  drawState(svg, 880, 160, "•", true, 8);
  opts.forEach(o => {
    const d = `M48,70 C150,${o.y} 700,${o.y} 872,160`;
    svg.appendChild(svgEl("path", { d, class: "edge" }));
    const t = svgEl("text", { x: 460, y: o.y - 6, class: "edge-label" });
    t.textContent = o.label;
    svg.appendChild(t);
  });

  // EXPR diagram - bottom half
  const title2 = svgEl("text", { x: 20, y: 330, class: "edge-label" });
  title2.setAttribute("text-anchor","start");
  title2.textContent = "⟨expr⟩  →  encadenamiento por precedencia";
  svg.appendChild(title2);

  const chain = ["factor","term","suma","comp","expr"];
  const ops =   ["", "* / %", "+ -", "== != < > <= >=", "and / or"];
  chain.forEach((label, i) => {
    const x = 80 + i * 170;
    drawState(svg, x, 360, label, false, 32);
    if (i > 0) {
      drawEdge(svg, x - 138, 360, x - 32, 360, "");
      drawSelfLoop(svg, x, 360, 32, ops[i]);
    }
  });
}

/* ---------------- LL1 trace table (static example) ---------------- */
function renderLL1Table() {
  // y = ( x + 3 ) * 2   $
  const steps = [
    ["1", "asignacion $", "ID = ( ID + NUM ) * NUM $", "asignacion → ID = expr"],
    ["2", "ID = expr $", "ID = ( ID + NUM ) * NUM $", "match ID (y)"],
    ["3", "= expr $", "= ( ID + NUM ) * NUM $", "match ="],
    ["4", "expr $", "( ID + NUM ) * NUM $", "expr → comp"],
    ["5", "comp $", "( ID + NUM ) * NUM $", "comp → suma"],
    ["6", "suma $", "( ID + NUM ) * NUM $", "suma → term suma'"],
    ["7", "term suma' $", "( ID + NUM ) * NUM $", "term → factor term'"],
    ["8", "factor term' suma' $", "( ID + NUM ) * NUM $", "factor → ( expr )"],
    ["9", "( expr ) term' suma' $", "( ID + NUM ) * NUM $", "match ("],
    ["10", "expr ) term' suma' $", "ID + NUM ) * NUM $", "expr → comp → suma → term suma'"],
    ["11", "term suma' ) term' suma' $", "ID + NUM ) * NUM $", "term → factor term'"],
    ["12", "factor term' suma' ) term' suma' $", "ID + NUM ) * NUM $", "factor → ID (x)"],
    ["13", "term' suma' ) term' suma' $", "+ NUM ) * NUM $", "term' → ε (lookahead '+')"],
    ["14", "suma' ) term' suma' $", "+ NUM ) * NUM $", "suma' → + term suma'"],
    ["15", "term suma' ) term' suma' $", "NUM ) * NUM $", "match '+'; term → factor term'"],
    ["16", "factor term' suma' ) term' suma' $", "NUM ) * NUM $", "factor → NUM (3)"],
    ["17", "term' suma' ) term' suma' $", ") * NUM $", "term' → ε ; suma' → ε (lookahead ')')"],
    ["18", ") term' suma' $", ") * NUM $", "match ')'"],
    ["19", "term' suma' $", "* NUM $", "term' → * factor term'"],
    ["20", "factor term' suma' $", "NUM $", "match '*'; factor → NUM (2)"],
    ["21", "term' suma' $", "$", "term' → ε ; suma' → ε"],
    ["22", "$", "$", "ACEPTAR — cadena reconocida"],
  ];
  const tbody = document.getElementById("ll1-table");
  tbody.innerHTML = steps.map(s =>
    `<tr><td>${s[0]}</td><td class="mono">${s[1]}</td><td class="mono">${s[2]}</td><td>${s[3]}</td></tr>`
  ).join("");
}

/* ---------------- Dynamic syntax tree (interactive simulator) ---------------- */
function astToTreeNode(ast) {
  if (!ast) return { label: "ε" };
  let label = ast.type;
  if (ast.value !== null && ast.value !== undefined) {
    label = `${ast.type}(${ast.value})`;
  }
  const children = (ast.children || []).map(astToTreeNode);
  return { label, children: children.length ? children : undefined };
}

function drawSyntaxTree(programAst) {
  const svg = document.getElementById("syntax-tree-svg");
  svg.innerHTML = "";
  if (!programAst.children || programAst.children.length === 0) {
    const t = svgEl("text", { x: 400, y: 200, class: "edge-label" });
    t.setAttribute("text-anchor", "middle");
    t.textContent = "(sin sentencias para mostrar)";
    svg.appendChild(t);
    return;
  }
  // limit to first 3 statements to keep tree readable
  const limited = { ...programAst, children: programAst.children.slice(0, 3) };
  const treeNode = astToTreeNode(limited);

  // dynamic viewBox height based on depth
  let maxDepth = 0;
  function depthOf(n, d) { maxDepth = Math.max(maxDepth, d); (n.children||[]).forEach(c => depthOf(c, d+1)); }
  depthOf(treeNode, 0);
  const H = Math.max(400, (maxDepth + 1) * 70);
  svg.setAttribute("viewBox", `0 0 800 ${H}`);

  renderTreeSvgGeneric(svg, treeNode, 800, H);
}

// same layout algorithm as renderTreeSvg but operating directly on an svg element with given W,H
function renderTreeSvgGeneric(svg, root, W, H) {
  const levels = [];
  function assign(node, depth) {
    if (!levels[depth]) levels[depth] = [];
    levels[depth].push(node);
    (node.children || []).forEach(c => assign(c, depth + 1));
  }
  assign(root, 0);
  const levelHeight = H / (levels.length + 0.5);

  function positionSubtree(node) {
    if (!node.children || node.children.length === 0) return { width: 100, node };
    const childLayouts = node.children.map(c => positionSubtree(c));
    const totalWidth = childLayouts.reduce((a,b)=>a+b.width, 0);
    return { width: Math.max(100, totalWidth), node, childLayouts };
  }
  const layout = positionSubtree(root);

  function place(node, layoutNode, xStart, xEnd, depth) {
    node._x = (xStart + xEnd) / 2;
    node._y = 30 + depth * levelHeight;
    if (layoutNode.childLayouts) {
      let x = xStart;
      node.children.forEach((c, i) => {
        const cl = layoutNode.childLayouts[i];
        const span = (xEnd - xStart) * (cl.width / layoutNode.width);
        place(c, cl, x, x + span, depth + 1);
        x += span;
      });
    }
  }
  place(root, layout, 10, W - 10, 0);

  function drawEdges(node) {
    (node.children || []).forEach(c => {
      svg.appendChild(svgEl("line", { x1: node._x, y1: node._y + 14, x2: c._x, y2: c._y - 14, class: "tree-edge" }));
      drawEdges(c);
    });
  }
  drawEdges(root);

  function drawNodes(node) {
    const isTerm = !node.children || node.children.length === 0;
    const g = svgEl("g", { class: "tree-node" + (isTerm ? " term" : "") });
    const w = Math.max(46, node.label.length * 7.5 + 14);
    g.appendChild(svgEl("rect", { x: node._x - w/2, y: node._y - 12, width: w, height: 24, rx: 5 }));
    const t = svgEl("text", { x: node._x, y: node._y });
    t.textContent = node.label;
    g.appendChild(t);
    svg.appendChild(g);
    (node.children || []).forEach(drawNodes);
  }
  drawNodes(root);
}

/* ---------------- INIT ---------------- */
document.addEventListener("DOMContentLoaded", () => {
  drawAfdId();
  drawAfdNum();
  drawAfdStr();
  drawAfdOp();
  drawDiscriminator();
  fixMultilineLabels("svg-discriminador");

  renderTreeSvg("tree-assign", buildTreeAssign());
  renderTreeSvg("tree-if", buildTreeIf());
  renderTreeSvg("tree-while", buildTreeWhile());
  renderTreeSvg("tree-func", buildTreeFunc());

  drawConway();
  renderLL1Table();
});
