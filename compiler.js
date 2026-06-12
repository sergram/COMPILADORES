/* =========================================================
   PyLex / PySyn — Lexer + Parser LL(1) para subconjunto de Python
   ========================================================= */

const KEYWORDS = new Set([
  "if","elif","else","while","for","in","def","return","print",
  "and","or","not","True","False","None"
]);

const TWO_CHAR_OPS = ["==","!=","<=",">="];
const ONE_CHAR_OPS = ["+","-","*","/","%","=","<",">"];
const DELIMS = ["(",")","[","]",":",","];

/* ---------------------------------------------------------
   LEXER
   --------------------------------------------------------- */
function tokenize(source) {
  const tokens = [];
  const errors = [];
  const lines = source.split("\n");
  const indentStack = [0];

  for (let li = 0; li < lines.length; li++) {
    const rawLine = lines[li];
    const lineNum = li + 1;

    // strip comment
    let line = rawLine;
    let commentIdx = -1;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (c === '"' || c === "'") {
        // skip string literal
        const quote = c;
        let j = i + 1;
        while (j < line.length && line[j] !== quote) {
          if (line[j] === "\\") j++;
          j++;
        }
        i = j;
        continue;
      }
      if (c === "#") { commentIdx = i; break; }
    }
    if (commentIdx >= 0) line = line.slice(0, commentIdx);

    const trimmed = line.trim();
    if (trimmed.length === 0) {
      continue; // blank/comment-only lines: no NEWLINE token needed for this simplified lexer
    }

    // indentation
    let indent = 0;
    for (const ch of line) {
      if (ch === " ") indent++;
      else if (ch === "\t") indent += 4;
      else break;
    }

    if (indent > indentStack[indentStack.length - 1]) {
      indentStack.push(indent);
      tokens.push({ lexeme: "<INDENT>", type: "INDENT", line: lineNum });
    }
    while (indent < indentStack[indentStack.length - 1]) {
      indentStack.pop();
      tokens.push({ lexeme: "<DEDENT>", type: "DEDENT", line: lineNum });
    }
    if (indentStack[indentStack.length - 1] !== indent) {
      // mismatched indent — push current as new level to keep going
      indentStack.push(indent);
    }

    // tokenize the trimmed content
    let i = 0;
    while (i < trimmed.length) {
      const c = trimmed[i];

      if (c === " " || c === "\t") { i++; continue; }

      // identifier / keyword
      if (/[a-zA-Z_]/.test(c)) {
        let j = i;
        while (j < trimmed.length && /[a-zA-Z0-9_]/.test(trimmed[j])) j++;
        const lex = trimmed.slice(i, j);
        const type = KEYWORDS.has(lex) ? "KEYWORD" : "ID";
        tokens.push({ lexeme: lex, type, line: lineNum });
        i = j;
        continue;
      }

      // number
      if (/[0-9]/.test(c)) {
        let j = i;
        while (j < trimmed.length && /[0-9]/.test(trimmed[j])) j++;
        if (trimmed[j] === "." && /[0-9]/.test(trimmed[j+1] || "")) {
          j++;
          while (j < trimmed.length && /[0-9]/.test(trimmed[j])) j++;
        }
        tokens.push({ lexeme: trimmed.slice(i, j), type: "NUM", line: lineNum });
        i = j;
        continue;
      }

      // string
      if (c === '"' || c === "'") {
        const quote = c;
        let j = i + 1;
        let closed = false;
        while (j < trimmed.length) {
          if (trimmed[j] === "\\") { j += 2; continue; }
          if (trimmed[j] === quote) { closed = true; j++; break; }
          j++;
        }
        if (!closed) {
          errors.push({ line: lineNum, type: "Cadena sin cerrar", lexeme: trimmed.slice(i) });
          tokens.push({ lexeme: trimmed.slice(i), type: "STR", line: lineNum });
          i = trimmed.length;
          continue;
        }
        tokens.push({ lexeme: trimmed.slice(i, j), type: "STR", line: lineNum });
        i = j;
        continue;
      }

      // two-char operators
      const two = trimmed.slice(i, i + 2);
      if (TWO_CHAR_OPS.includes(two)) {
        tokens.push({ lexeme: two, type: "OP", line: lineNum });
        i += 2;
        continue;
      }

      // one-char operators
      if (ONE_CHAR_OPS.includes(c)) {
        tokens.push({ lexeme: c, type: "OP", line: lineNum });
        i++;
        continue;
      }

      // delimiters
      if (DELIMS.includes(c)) {
        tokens.push({ lexeme: c, type: "DEL", line: lineNum });
        i++;
        continue;
      }

      // unrecognized character
      errors.push({ line: lineNum, type: "Carácter no reconocido", lexeme: c });
      i++;
    }

    tokens.push({ lexeme: "<NEWLINE>", type: "NEWLINE", line: lineNum });
  }

  while (indentStack.length > 1) {
    indentStack.pop();
    tokens.push({ lexeme: "<DEDENT>", type: "DEDENT", line: lines.length });
  }

  tokens.push({ lexeme: "<EOF>", type: "EOF", line: lines.length });

  return { tokens, errors, lineCount: lines.filter(l => l.trim().length > 0).length };
}

/* ---------------------------------------------------------
   SYMBOL TABLE
   --------------------------------------------------------- */
function buildSymbolTable(tokens) {
  const map = new Map();
  for (const tok of tokens) {
    if (tok.type === "ID") {
      if (!map.has(tok.lexeme)) {
        map.set(tok.lexeme, { name: tok.lexeme, firstLine: tok.line, count: 1 });
      } else {
        map.get(tok.lexeme).count++;
      }
    }
  }
  return Array.from(map.values());
}

/* ---------------------------------------------------------
   PARSER (LL1, recursive-descent) -> builds parse tree
   Grammar (subset):
   program    -> statement*
   statement  -> assignment | ifstmt | whilestmt | forstmt | funcdef | returnstmt | printstmt | expr
   block      -> NEWLINE INDENT statement* DEDENT
   assignment -> ID "=" expr
   ifstmt     -> "if" expr ":" block ("elif" expr ":" block)* ["else" ":" block]
   whilestmt  -> "while" expr ":" block
   forstmt    -> "for" ID "in" expr ":" block
   funcdef    -> "def" ID "(" params ")" ":" block
   params     -> [ ID ("," ID)* ]
   returnstmt -> "return" expr
   printstmt  -> "print" "(" args ")"
   args       -> [ expr ("," expr)* ]
   expr       -> comp (("and"|"or") comp)*
   comp       -> suma [ ("=="|"!="|"<"|">"|"<="|">=") suma ]
   suma       -> term (("+"|"-") term)*
   term       -> factor (("*"|"/"|"%") factor)*
   factor     -> ID | NUM | STR | "(" expr ")" | ID "(" args ")"
   --------------------------------------------------------- */

class Parser {
  constructor(tokens) {
    // filter out pure NEWLINE/INDENT/DEDENT noise where not meaningful but keep structure simplified:
    this.tokens = tokens.filter(t => t.type !== "NEWLINE" && t.type !== "INDENT" && t.type !== "DEDENT");
    this.pos = 0;
    this.errors = [];
    this.statements = [];
  }

  peek(offset = 0) { return this.tokens[this.pos + offset] || { lexeme: "<EOF>", type: "EOF", line: -1 }; }
  current() { return this.peek(); }

  advance() { const t = this.tokens[this.pos]; this.pos++; return t; }

  match(lexeme) {
    const t = this.current();
    if (t.lexeme === lexeme) { return this.advance(); }
    return null;
  }

  expect(lexeme, label) {
    const t = this.current();
    if (t.lexeme === lexeme) return this.advance();
    this.errors.push({
      line: t.line,
      type: "Error sintáctico",
      message: `Se esperaba '${lexeme}'${label ? " (" + label + ")" : ""} y se encontró '${t.lexeme}'`
    });
    // error-recovery: don't advance, return a synthetic token
    return { lexeme, type: "ERROR", line: t.line, synthetic: true };
  }

  node(type, children = [], value = null) {
    return { type, children, value };
  }

  parseProgram() {
    const children = [];
    while (this.current().type !== "EOF") {
      const before = this.pos;
      const stmt = this.parseStatement();
      children.push(stmt);
      this.statements.push(stmt);
      if (this.pos === before) {
        // avoid infinite loop on unexpected token
        this.errors.push({
          line: this.current().line,
          type: "Error sintáctico",
          message: `Token inesperado '${this.current().lexeme}'`
        });
        this.advance();
      }
    }
    return this.node("programa", children);
  }

  parseStatement() {
    const t = this.current();
    if (t.type === "ID" && this.peek(1).lexeme === "=") return this.parseAssignment();
    if (t.lexeme === "if") return this.parseIf();
    if (t.lexeme === "while") return this.parseWhile();
    if (t.lexeme === "for") return this.parseFor();
    if (t.lexeme === "def") return this.parseFuncDef();
    if (t.lexeme === "return") return this.parseReturn();
    if (t.lexeme === "print") return this.parsePrintAsExpr();
    return this.node("sentencia_expr", [this.parseExpr()]);
  }

  parseAssignment() {
    const id = this.advance();
    const eq = this.expect("=", "asignación");
    const expr = this.parseExpr();
    return this.node("asignacion", [
      this.node("ID", [], id.lexeme),
      this.node("=", [], "="),
      expr
    ]);
  }

  parseIf() {
    this.advance(); // if
    const cond = this.parseExpr();
    this.expect(":", "if");
    const block = this.parseBlock();
    const children = [this.node("if", [], "if"), cond, this.node(":", [], ":"), block];

    while (this.current().lexeme === "elif") {
      this.advance();
      const c2 = this.parseExpr();
      this.expect(":", "elif");
      const b2 = this.parseBlock();
      children.push(this.node("elif", [c2, this.node(":", [], ":"), b2]));
    }
    if (this.current().lexeme === "else") {
      this.advance();
      this.expect(":", "else");
      const b3 = this.parseBlock();
      children.push(this.node("else", [this.node(":", [], ":"), b3]));
    }
    return this.node("if_stmt", children);
  }

  parseWhile() {
    this.advance();
    const cond = this.parseExpr();
    this.expect(":", "while");
    const block = this.parseBlock();
    return this.node("while_stmt", [this.node("while", [], "while"), cond, this.node(":", [], ":"), block]);
  }

  parseFor() {
    this.advance();
    const id = this.expect_id();
    this.expect("in", "for");
    const expr = this.parseExpr();
    this.expect(":", "for");
    const block = this.parseBlock();
    return this.node("for_stmt", [
      this.node("for", [], "for"),
      this.node("ID", [], id.lexeme),
      this.node("in", [], "in"),
      expr,
      this.node(":", [], ":"),
      block
    ]);
  }

  parseFuncDef() {
    this.advance(); // def
    const id = this.expect_id();
    this.expect("(", "def");
    const params = this.parseParams();
    this.expect(")", "def");
    this.expect(":", "def");
    const block = this.parseBlock();
    return this.node("funcdef", [
      this.node("def", [], "def"),
      this.node("ID", [], id.lexeme),
      this.node("(", [], "("),
      params,
      this.node(")", [], ")"),
      this.node(":", [], ":"),
      block
    ]);
  }

  parseParams() {
    const children = [];
    if (this.current().type === "ID") {
      children.push(this.node("ID", [], this.advance().lexeme));
      while (this.current().lexeme === ",") {
        this.advance();
        children.push(this.node("ID", [], this.expect_id().lexeme));
      }
    }
    return this.node("params", children);
  }

  parseReturn() {
    this.advance();
    const expr = this.parseExpr();
    return this.node("return_stmt", [this.node("return", [], "return"), expr]);
  }

  parsePrintAsExpr() {
    // treat print(...) as factor inside an expression statement
    const expr = this.parseExpr();
    return this.node("sentencia_expr", [expr]);
  }

  expect_id() {
    const t = this.current();
    if (t.type === "ID") return this.advance();
    this.errors.push({
      line: t.line,
      type: "Error sintáctico",
      message: `Se esperaba un identificador y se encontró '${t.lexeme}'`
    });
    return { lexeme: "<id>", type: "ERROR", line: t.line, synthetic: true };
  }

  // Since this simplified token stream has no INDENT/DEDENT/NEWLINE markers
  // (filtered out for ease of LL1 parsing of single-line statements),
  // a "block" is approximated as either a single statement on the same line
  // sequence (for the static demo) — for the interactive simulator we parse
  // a block as one-or-more statements until a DEDENT-equivalent is implied
  // by indentation, tracked separately. Here we keep it simple: a block is
  // exactly one statement (covers the canonical examples); if more
  // statements follow at the same logical block they are parsed too via
  // lookahead heuristic in parseBlockMulti.
  parseBlock() {
    return this.parseBlockMulti();
  }

  parseBlockMulti() {
    // Consume statements while they look like they belong to the block.
    // Heuristic: at least one statement; stop at elif/else/EOF or dedent markers
    // (already stripped). We rely on the indentLevels map built before filtering.
    const children = [];
    const stop = new Set(["elif", "else"]);
    do {
      if (this.current().type === "EOF") break;
      if (stop.has(this.current().lexeme)) break;
      const before = this.pos;
      children.push(this.parseStatement());
      if (this.pos === before) { this.advance(); break; }
    } while (this.blockContinues());
    return this.node("bloque", children);
  }

  blockContinues() {
    // continue block while next token's recorded indent >= current block indent
    const t = this.current();
    if (t.type === "EOF") return false;
    if (["elif", "else"].includes(t.lexeme)) return false;
    if (t.indent === undefined) return false;
    return t.indent >= (this._blockIndent || 0) && t.indent > 0 && t.indent === t.indent; // simplified
  }

  /* ---- expressions ---- */
  parseExpr() {
    let left = this.parseComp();
    while (this.current().lexeme === "and" || this.current().lexeme === "or") {
      const op = this.advance();
      const right = this.parseComp();
      left = this.node("expr", [left, this.node("op", [], op.lexeme), right]);
    }
    return left;
  }

  parseComp() {
    let left = this.parseSuma();
    const relOps = ["==", "!=", "<", ">", "<=", ">="];
    if (relOps.includes(this.current().lexeme)) {
      const op = this.advance();
      const right = this.parseSuma();
      return this.node("comp", [left, this.node("op", [], op.lexeme), right]);
    }
    return left;
  }

  parseSuma() {
    let left = this.parseTerm();
    while (this.current().lexeme === "+" || this.current().lexeme === "-") {
      const op = this.advance();
      const right = this.parseTerm();
      left = this.node("suma", [left, this.node("op", [], op.lexeme), right]);
    }
    return left;
  }

  parseTerm() {
    let left = this.parseFactor();
    while (["*", "/", "%"].includes(this.current().lexeme)) {
      const op = this.advance();
      const right = this.parseFactor();
      left = this.node("term", [left, this.node("op", [], op.lexeme), right]);
    }
    return left;
  }

  parseFactor() {
    const t = this.current();
    if (t.type === "NUM") { this.advance(); return this.node("NUM", [], t.lexeme); }
    if (t.type === "STR") { this.advance(); return this.node("STR", [], t.lexeme); }
    if (t.lexeme === "True" || t.lexeme === "False" || t.lexeme === "None") {
      this.advance(); return this.node("KEYWORD", [], t.lexeme);
    }
    if (t.lexeme === "(") {
      this.advance();
      const e = this.parseExpr();
      this.expect(")", "expresión");
      return this.node("factor_parens", [this.node("(", [], "("), e, this.node(")", [], ")")]);
    }
    if (t.type === "ID" || t.lexeme === "print") {
      this.advance();
      if (this.current().lexeme === "(") {
        this.advance();
        const args = this.parseArgs();
        this.expect(")", "llamada a función");
        return this.node("llamada", [this.node("ID", [], t.lexeme), this.node("(", [], "("), args, this.node(")", [], ")")]);
      }
      return this.node("ID", [], t.lexeme);
    }
    // error
    this.errors.push({
      line: t.line,
      type: "Error sintáctico",
      message: `Token inesperado '${t.lexeme}' en expresión`
    });
    this.advance();
    return this.node("ERROR", [], t.lexeme);
  }

  parseArgs() {
    const children = [];
    if (this.current().lexeme !== ")") {
      children.push(this.parseExpr());
      while (this.current().lexeme === ",") {
        this.advance();
        children.push(this.parseExpr());
      }
    }
    return this.node("args", children);
  }
}

/* ---------------------------------------------------------
   A more robust block-aware parser using indentation levels
   We re-tokenize keeping indent info per logical line, then
   build a nested statement structure recursively.
   --------------------------------------------------------- */
function parseProgramWithIndent(source) {
  const lex = tokenize(source);
  // group tokens into logical lines (ignore blank), capturing indent
  const lines = [];
  let cur = [];
  let curIndent = 0;
  let pendingIndentTokens = [];

  // Re-derive logical lines with indent from raw tokens stream
  // We re-run a simpler pass on source for indent + content tokens
  const rawLines = source.split("\n");
  let i = 0;
  const logicalLines = [];
  for (let li = 0; li < rawLines.length; li++) {
    let line = rawLines[li];
    // strip comments (simple)
    let inStr = null;
    let cut = -1;
    for (let k = 0; k < line.length; k++) {
      const c = line[k];
      if (inStr) { if (c === inStr && line[k-1] !== "\\") inStr = null; continue; }
      if (c === '"' || c === "'") { inStr = c; continue; }
      if (c === "#") { cut = k; break; }
    }
    if (cut >= 0) line = line.slice(0, cut);
    if (line.trim().length === 0) continue;
    let indent = 0;
    for (const ch of line) {
      if (ch === " ") indent++;
      else if (ch === "\t") indent += 4;
      else break;
    }
    logicalLines.push({ text: line.trim(), indent, lineNum: li + 1 });
  }

  // tokenize each logical line's content, tagging tokens with line + indent
  const tokenLines = logicalLines.map(ll => {
    const toks = tokenizeLineContent(ll.text, ll.lineNum);
    toks.forEach(t => t.indent = ll.indent);
    return { indent: ll.indent, lineNum: ll.lineNum, tokens: toks };
  });

  const errors = [];
  let pos = 0; // index into tokenLines

  function peekLine() { return tokenLines[pos]; }

  function parseBlock(parentIndent) {
    const children = [];
    while (pos < tokenLines.length && tokenLines[pos].indent > parentIndent) {
      children.push(parseStatementLine());
    }
    return { type: "bloque", children, value: null };
  }

  function parseStatementLine() {
    const lineObj = tokenLines[pos];
    const toks = lineObj.tokens.slice();
    toks.push({ lexeme: "<EOF>", type: "EOF", line: lineObj.lineNum });
    const p = new Parser(toks);
    p._blockIndent = lineObj.indent;

    const first = p.current();
    let node;

    if (first.lexeme === "if") {
      node = parseCompoundIf(lineObj.indent);
      return node;
    }
    if (first.lexeme === "while") {
      pos++;
      const cond = subParseExpr(toks);
      const block = parseBlock(lineObj.indent);
      return { type: "while_stmt", value: null, children: [
        { type: "while", children: [], value: "while" },
        cond,
        { type: ":", children: [], value: ":" },
        block
      ]};
    }
    if (first.lexeme === "for") {
      pos++;
      const { idNode, exprNode } = subParseFor(toks);
      const block = parseBlock(lineObj.indent);
      return { type: "for_stmt", value: null, children: [
        { type: "for", children: [], value: "for" },
        idNode,
        { type: "in", children: [], value: "in" },
        exprNode,
        { type: ":", children: [], value: ":" },
        block
      ]};
    }
    if (first.lexeme === "def") {
      pos++;
      const { idNode, paramsNode } = subParseFuncHeader(toks);
      const block = parseBlock(lineObj.indent);
      return { type: "funcdef", value: null, children: [
        { type: "def", children: [], value: "def" },
        idNode,
        { type: "(", children: [], value: "(" },
        paramsNode,
        { type: ")", children: [], value: ")" },
        { type: ":", children: [], value: ":" },
        block
      ]};
    }
    if (first.lexeme === "return") {
      pos++;
      const expr = subParseExpr(toks);
      return { type: "return_stmt", value: null, children: [
        { type: "return", children: [], value: "return" }, expr
      ]};
    }
    if (first.type === "ID" && toks[1] && toks[1].lexeme === "=") {
      pos++;
      const expr = subParseExpr(toks);
      return { type: "asignacion", value: null, children: [
        { type: "ID", children: [], value: first.lexeme },
        { type: "=", children: [], value: "=" },
        expr
      ]};
    }
    // generic expression statement (print, etc.)
    pos++;
    const expr = subParseExpr(toks);
    errors.push(...lastErrors);
    return { type: "sentencia_expr", value: null, children: [expr] };
  }

  let lastErrors = [];
  function subParseExpr(toks) {
    // toks includes the full line; we need to parse starting after the statement keyword if any
    // strategy: find where expression begins based on statement shape
    let startIdx = 0;
    if (toks[0].lexeme === "while" || toks[0].lexeme === "return") startIdx = 1;
    else if (toks[0].type === "ID" && toks[1] && toks[1].lexeme === "=") startIdx = 2;
    const exprToks = [];
    for (let k = startIdx; k < toks.length; k++) {
      if (toks[k].lexeme === ":" ) break;
      if (toks[k].type === "EOF") break;
      exprToks.push(toks[k]);
    }
    exprToks.push({ lexeme: "<EOF>", type: "EOF", line: toks[0].line });
    const p = new Parser(exprToks);
    const node = p.parseExpr();
    lastErrors = p.errors;
    errors.push(...p.errors);
    return node;
  }

  function subParseFor(toks) {
    // for ID in <expr> :
    const idTok = toks[1];
    const idNode = { type: "ID", children: [], value: idTok ? idTok.lexeme : "<id>" };
    if (!idTok || idTok.type !== "ID") {
      errors.push({ line: toks[0].line, type: "Error sintáctico", message: `Se esperaba identificador después de 'for'` });
    }
    const exprToks = [];
    for (let k = 3; k < toks.length; k++) {
      if (toks[k].lexeme === ":" || toks[k].type === "EOF") break;
      exprToks.push(toks[k]);
    }
    exprToks.push({ lexeme: "<EOF>", type: "EOF", line: toks[0].line });
    const p = new Parser(exprToks);
    const exprNode = p.parseExpr();
    errors.push(...p.errors);
    return { idNode, exprNode };
  }

  function subParseFuncHeader(toks) {
    // def ID ( params ) :
    const idTok = toks[1];
    const idNode = { type: "ID", children: [], value: idTok ? idTok.lexeme : "<id>" };
    const paramsChildren = [];
    let k = 3; // after def ID (
    while (k < toks.length && toks[k].lexeme !== ")") {
      if (toks[k].type === "ID") paramsChildren.push({ type: "ID", children: [], value: toks[k].lexeme });
      k++;
    }
    return { idNode, paramsNode: { type: "params", children: paramsChildren, value: null } };
  }

  function parseCompoundIf(parentIndent) {
    const lineObj = tokenLines[pos];
    const toks = lineObj.tokens;
    pos++;
    const cond = subParseExpr(toks);
    const block = parseBlock(lineObj.indent);
    const children = [
      { type: "if", children: [], value: "if" }, cond, { type: ":", children: [], value: ":" }, block
    ];
    while (pos < tokenLines.length && tokenLines[pos].indent === lineObj.indent && tokenLines[pos].tokens[0].lexeme === "elif") {
      const elifLine = tokenLines[pos];
      pos++;
      const c2 = subParseExpr(elifLine.tokens);
      const b2 = parseBlock(elifLine.indent);
      children.push({ type: "elif", children: [c2, { type: ":", children: [], value: ":" }, b2], value: null });
    }
    if (pos < tokenLines.length && tokenLines[pos].indent === lineObj.indent && tokenLines[pos].tokens[0].lexeme === "else") {
      const elseLine = tokenLines[pos];
      pos++;
      const b3 = parseBlock(elseLine.indent);
      children.push({ type: "else", children: [{ type: ":", children: [], value: ":" }, b3], value: null });
    }
    return { type: "if_stmt", children, value: null };
  }

  const programChildren = [];
  while (pos < tokenLines.length) {
    programChildren.push(parseStatementLine());
  }

  return { tree: { type: "programa", children: programChildren, value: null }, errors, tokens: lex.tokens, lex };
}

function tokenizeLineContent(text, lineNum) {
  const toks = [];
  let i = 0;
  while (i < text.length) {
    const c = text[i];
    if (c === " " || c === "\t") { i++; continue; }
    if (/[a-zA-Z_]/.test(c)) {
      let j = i;
      while (j < text.length && /[a-zA-Z0-9_]/.test(text[j])) j++;
      const lex = text.slice(i, j);
      toks.push({ lexeme: lex, type: KEYWORDS.has(lex) ? "KEYWORD" : "ID", line: lineNum });
      i = j; continue;
    }
    if (/[0-9]/.test(c)) {
      let j = i;
      while (j < text.length && /[0-9]/.test(text[j])) j++;
      if (text[j] === "." && /[0-9]/.test(text[j+1] || "")) {
        j++;
        while (j < text.length && /[0-9]/.test(text[j])) j++;
      }
      toks.push({ lexeme: text.slice(i, j), type: "NUM", line: lineNum });
      i = j; continue;
    }
    if (c === '"' || c === "'") {
      const quote = c;
      let j = i + 1;
      while (j < text.length && text[j] !== quote) { if (text[j] === "\\") j++; j++; }
      j = Math.min(j + 1, text.length);
      toks.push({ lexeme: text.slice(i, j), type: "STR", line: lineNum });
      i = j; continue;
    }
    const two = text.slice(i, i+2);
    if (TWO_CHAR_OPS.includes(two)) { toks.push({ lexeme: two, type: "OP", line: lineNum }); i += 2; continue; }
    if (ONE_CHAR_OPS.includes(c)) { toks.push({ lexeme: c, type: "OP", line: lineNum }); i++; continue; }
    if (DELIMS.includes(c)) { toks.push({ lexeme: c, type: "DEL", line: lineNum }); i++; continue; }
    toks.push({ lexeme: c, type: "UNKNOWN", line: lineNum });
    i++;
  }
  return toks;
}

/* ---------------------------------------------------------
   RENDER TOKENS / SYMBOL TABLE / ERRORS
   --------------------------------------------------------- */
function renderTokens(tokens) {
  const out = document.getElementById("tokens-out");
  out.innerHTML = "";
  for (const t of tokens) {
    if (t.type === "EOF") continue;
    const span = document.createElement("span");
    span.className = "token tok-" + t.type;
    span.textContent = `${t.lexeme} `;
    span.title = `${t.type} (línea ${t.line})`;
    out.appendChild(span);
  }
}

function renderSymbolTable(symbols) {
  const tbody = document.getElementById("symtable-out");
  tbody.innerHTML = "";
  symbols.forEach((s, idx) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `<td>${idx+1}</td><td class="mono">${s.name}</td><td>${s.firstLine}</td><td>${s.count}</td>`;
    tbody.appendChild(tr);
  });
}

function renderLexErrors(errors) {
  const box = document.getElementById("lex-errors-out");
  if (errors.length === 0) {
    box.innerHTML = `<div class="ok-box">No se detectaron errores léxicos.</div>`;
    return;
  }
  box.innerHTML = errors.map(e =>
    `<div class="error-box">Línea ${e.line}: ${e.type} → "${e.lexeme}"</div>`
  ).join("");
}

function renderSynErrors(errors) {
  const box = document.getElementById("syn-errors-out");
  if (errors.length === 0) {
    box.innerHTML = `<div class="ok-box">No se detectaron errores sintácticos.</div>`;
    return;
  }
  // dedupe
  const seen = new Set();
  const uniq = errors.filter(e => {
    const k = e.line + "|" + e.message;
    if (seen.has(k)) return false;
    seen.add(k); return true;
  });
  box.innerHTML = uniq.map(e =>
    `<div class="error-box">Línea ${e.line}: ${e.message}</div>`
  ).join("");
}

function renderStatementsList(tree) {
  const out = document.getElementById("syn-statements-out");
  const lines = [];
  for (const stmt of tree.children) {
    lines.push("• " + describeStatement(stmt));
  }
  out.innerHTML = lines.map(l => `<div>${l}</div>`).join("");
}

function describeStatement(node) {
  switch (node.type) {
    case "asignacion": return `Asignación: ${node.children[0].value} = ...`;
    case "if_stmt": return `Sentencia if / elif / else`;
    case "while_stmt": return `Bucle while`;
    case "for_stmt": return `Bucle for ${node.children[1].value} in ...`;
    case "funcdef": return `Definición de función ${node.children[1].value}(...)`;
    case "return_stmt": return `Sentencia return`;
    case "sentencia_expr": return `Expresión / llamada`;
    default: return node.type;
  }
}

/* ---------------------------------------------------------
   MAIN ANALYZE
   --------------------------------------------------------- */
function runAnalysis() {
  const source = document.getElementById("code-input").value;

  const lex = tokenize(source);
  renderTokens(lex.tokens);
  const symbols = buildSymbolTable(lex.tokens);
  renderSymbolTable(symbols);
  renderLexErrors(lex.errors);

  document.getElementById("stat-lines").textContent = lex.lineCount;
  document.getElementById("stat-tokens").textContent = lex.tokens.filter(t=>t.type!=="EOF").length;
  document.getElementById("stat-symbols").textContent = symbols.length;
  document.getElementById("stat-errors").textContent = lex.errors.length;

  // syntax
  const result = parseProgramWithIndent(source);
  renderSynErrors(result.errors);
  renderStatementsList(result.tree);
  drawSyntaxTree(result.tree);

  document.getElementById("stat-errors").textContent = (lex.errors.length + result.errors.length);
}

document.addEventListener("DOMContentLoaded", () => {
  document.getElementById("btn-analyze").addEventListener("click", runAnalysis);
  document.getElementById("btn-reset").addEventListener("click", () => {
    document.getElementById("code-input").value = "";
  });

  // nav tabs
  document.querySelectorAll("#nav button").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("#nav button").forEach(b => b.classList.remove("active"));
      document.querySelectorAll("main > section").forEach(s => s.classList.remove("active"));
      btn.classList.add("active");
      document.getElementById(btn.dataset.target).classList.add("active");
    });
  });

  // app tabs
  document.querySelectorAll(".tab-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".tab-btn").forEach(b => b.classList.remove("active"));
      document.querySelectorAll(".app-pane").forEach(p => p.classList.remove("active"));
      btn.classList.add("active");
      document.getElementById(btn.dataset.pane).classList.add("active");
    });
  });

  // run once initially
  runAnalysis();

  // static demo content for section 1.4
  renderStaticLexTable();
});

function renderStaticLexTable() {
  const code = `if x >= 10:\n    print(x)`;
  const lex = tokenize(code);
  const tbody = document.getElementById("static-lex-table");
  let idx = 1;
  tbody.innerHTML = "";
  for (const t of lex.tokens) {
    if (t.type === "EOF") continue;
    const tr = document.createElement("tr");
    tr.innerHTML = `<td>${idx++}</td><td class="mono">${t.lexeme}</td><td><span class="token tok-${t.type}">${t.type}</span></td><td>${t.line}</td>`;
    tbody.appendChild(tr);
  }
}
