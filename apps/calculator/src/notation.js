import { state } from './math.js';

function math(tag, ...children) {
  const node = document.createElementNS('http://www.w3.org/1998/Math/MathML', tag);
  node.append(...children);
  return node;
}

const op = value => math('mo', value);
const row = (...nodes) => math('mrow', ...nodes);
const number = value => math('mn', state.locale === 'ru-RU' ? String(value).replace('.', ',') : String(value));

function layout(n) {
  switch (n.type) {
    case 'number': return number(n.value);
    case 'unit': return row(number(n.value), math('mtext', ' ' + n.unit.symbol));
    case 'name': return math('mi', n.name === 'pi' ? 'π' : n.name);
    case 'group': return row(op('('), layout(n.arg), op(')'));
    case 'postfix': return row(layout(n.arg), op(n.op));
    case 'unary': return row(op(n.op), layout(n.arg));
    case 'binary': {
      if (n.op === '/') return math('mfrac', layout(n.left), layout(n.right));
      if (n.op === '^') return math('msup', layout(n.left), layout(n.right));
      return row(layout(n.left), op(n.implicit ? '⁢' : n.op === '*' ? '×' : n.op), layout(n.right));
    }
    case 'call': {
      const arg = n.args[0];
      if (n.name === 'sqrt') return math('msqrt', layout(arg.type === 'group' ? arg.arg : arg));
      if (n.name === 'cbrt') return math('mroot', layout(arg), number(3));
      const args = n.args.flatMap((item, i) => i ? [op(';'), layout(item)] : [layout(item)]);
      return row(math('mi', n.name), op('('), ...args, op(')'));
    }
  }
}

export function notation({ assignment, tree, right, target }) {
  const result = math('math');
  if (assignment) result.append(math('mi', assignment), op('='));
  result.append(layout(tree));
  if (right) result.append(op('='), layout(right));
  if (target) result.append(op('→'), math('mtext', target.symbol));
  return result;
}
