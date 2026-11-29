import { position, projection } from './geometry.mjs';
import { SAMPLE, copyYear, lookup, validateData } from './model.mjs';

const STORAGE_KEY = 'school-district-map/v1';
const WIDTH = 900, HEIGHT = 580;
const palette = ['#16746b', '#2265ac', '#875da6', '#a85a30', '#477321'];
const byId = id => document.getElementById(id);
const map = byId('map'), layers = byId('layers'), editor = byId('editor');
const info = message => { byId('status').textContent = message; };
let data = structuredClone(SAMPLE);
try {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored !== null) data = validateData(JSON.parse(stored));
} catch {
  info('无法读取本地数据，当前展示示例。');
}
let year = Object.keys(data).sort().at(-1);
let selected = null, draft = null, dirty = false, drawing = false, queryPoint = null;
let view;

function save(next) {
  validateData(next);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  data = next;
}

function svg(tag, attrs, label = '') {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, value);
  node.textContent = label;
  return node;
}

function paint() {
  layers.replaceChildren();
  const points = path => path.map(view.draw).map(point => point.join(',')).join(' ');
  for (const [i, district] of data[year].entries()) {
    if (draft?.id === district.id) continue;
    const color = palette[i % palette.length];
    layers.append(svg('polygon', { points: points(district.path), fill: color, 'fill-opacity': .19, stroke: color,
      'stroke-width': 2, 'data-district': district.id }));
    const center = district.path.reduce(([x, y], [lng, lat]) => [x + lng, y + lat], [0, 0]).map(v => v / district.path.length);
    const [x, y] = view.draw(center);
    layers.append(svg('text', { x, y, class: 'map-label' }, district.name));
  }
  if (draft?.path.length) {
    layers.append(svg(draft.path.length > 2 ? 'polygon' : 'polyline', { points: points(draft.path),
      fill: '#d78728', 'fill-opacity': .12, stroke: '#b36a16', 'stroke-width': 3, 'stroke-dasharray': '7 4' }));
    for (const [i, point] of draft.path.entries()) {
      const [cx, cy] = view.draw(point);
      layers.append(svg('circle', { cx, cy, r: 6, fill: '#b36a16', stroke: '#fff', 'stroke-width': 2 }));
      layers.append(svg('text', { x: cx, y: cy - 12, class: 'map-label' }, String(i + 1)));
    }
  }
  if (queryPoint) {
    const [cx, cy] = view.draw(queryPoint);
    layers.append(svg('circle', { cx, cy, r: 7, fill: '#183445', stroke: 'white', 'stroke-width': 2 }));
  }
}

function fit() {
  view = projection([...data[year].flatMap(d => d.path), ...(draft?.path ?? [])], WIDTH, HEIGHT);
  paint();
}

function options(select, entries, value) {
  select.replaceChildren(...entries.map(([id, name]) => new Option(name, id, false, id === value)));
}

function refresh() {
  options(byId('year'), Object.keys(data).sort().map(y => [y, y]), year);
  options(byId('district'), [['', '请选择'], ...data[year].map(d => [d.id, d.name])], selected ?? '');
}

function showQuery(point) {
  const matches = lookup(data[year], point);
  queryPoint = point;
  const result = byId('result');
  result.replaceChildren();
  const summary = document.createElement('p');
  summary.textContent = matches.length ? `命中 ${matches.length} 个片区` : '该坐标未命中当前年份的片区。';
  result.append(summary);
  if (matches.length) {
    const list = document.createElement('ul');
    for (const d of matches) {
      const item = document.createElement('li');
      item.textContent = `${d.name} · ${d.schools.join('、')}`;
      list.append(item);
    }
    result.append(list);
  }
  paint();
}

function setDrawing(active) {
  drawing = active;
  byId('draw').setAttribute('aria-pressed', String(active));
  byId('map-note').textContent = active ? '沿边界顺序在图上加点。可修改坐标，保存后生效。' : '点选图上位置，或在查询框输入经纬度。';
  map.classList.toggle('drawing', active);
}

function acceptDiscard() {
  return !dirty || window.confirm('放弃尚未保存的片区修改？');
}

function fillVertices() {
  byId('vertices').value = draft.path.map(p => p.join(', ')).join('\n');
}

function readVertices() {
  const rows = byId('vertices').value.split('\n').map(row => row.trim()).filter(Boolean);
  const points = rows.map(row => row.split(/[,，]/).map(n => n.trim()));
  if (points.length > 200 || points.some(p => p.some(n => !n) || !position(p.map(Number)))) {
    throw new Error('边界每行应为一组有效经纬度，最多 200 点。');
  }
  return points.map(p => p.map(Number));
}

function edit(district) {
  draft = district ? structuredClone(district) : null;
  selected = district?.id ?? null;
  editor.hidden = !draft;
  dirty = false;
  setDrawing(false);
  if (draft) {
    byId('name').value = draft.name;
    byId('schools').value = draft.schools.join('\n');
    fillVertices();
  }
  refresh();
  paint();
}

function switchYear(next) {
  year = next;
  queryPoint = null;
  byId('result').textContent = '请选择位置查询当前年份。';
  edit(null);
  fit();
}

byId('fit').addEventListener('click', fit);
byId('year').addEventListener('change', event => {
  if (acceptDiscard()) switchYear(event.target.value);
  else refresh();
});
byId('query').addEventListener('submit', event => {
  event.preventDefault();
  showQuery([byId('longitude').valueAsNumber, byId('latitude').valueAsNumber]);
});
byId('district').addEventListener('change', event => {
  if (acceptDiscard()) edit(data[year].find(d => d.id === event.target.value));
  else refresh();
});
byId('add').addEventListener('click', () => {
  if (!acceptDiscard()) return;
  edit({ id: crypto.randomUUID(), name: '', path: [], schools: [] });
  dirty = true;
  byId('name').focus();
});
byId('cancel').addEventListener('click', () => { if (acceptDiscard()) edit(null); });
byId('draw').addEventListener('click', () => setDrawing(!drawing));
editor.addEventListener('input', () => {
  dirty = true;
  try { draft.path = readVertices(); paint(); } catch { /* Keep the last valid preview during input. */ }
});
byId('undo').addEventListener('click', () => {
  try {
    draft.path = readVertices().slice(0, -1);
    fillVertices();
    dirty = true;
    paint();
  } catch (error) { info(error.message); }
});
map.addEventListener('click', event => {
  const transform = map.getScreenCTM();
  if (!transform) return;
  const xy = new DOMPoint(event.clientX, event.clientY).matrixTransform(transform.inverse());
  if (xy.x < 0 || xy.x > WIDTH || xy.y < 0 || xy.y > HEIGHT) return;
  const point = view.read([xy.x, xy.y]).map(n => Number(n.toFixed(7)));
  if (!position(point)) return;
  if (drawing && draft) {
    try {
      const entered = readVertices();
      if (entered.length >= 200) throw new Error('边界最多 200 点。');
      draft.path = [...entered, point];
      fillVertices();
      dirty = true;
      paint();
    } catch (error) { info(error.message); }
    return;
  }
  byId('longitude').value = point[0];
  byId('latitude').value = point[1];
  showQuery(point);
});
editor.addEventListener('submit', event => {
  event.preventDefault();
  try {
    const next = { id: draft.id, name: byId('name').value.trim(), path: readVertices(),
      schools: byId('schools').value.split('\n').map(line => line.trim()).filter(Boolean) };
    const districts = data[year].some(d => d.id === next.id)
      ? data[year].map(d => d.id === next.id ? next : d) : [...data[year], next];
    save({ ...data, [year]: districts });
    edit(null);
    fit();
    if (queryPoint) showQuery(queryPoint);
    info(`已保存 ${year} 年的${next.name}。`);
  } catch (error) { info(`保存失败：${error.message}`); }
});
byId('copy').addEventListener('submit', event => {
  event.preventDefault();
  if (!acceptDiscard()) return;
  const target = byId('new-year').value.trim();
  try {
    save(copyYear(data, year, target));
    switchYear(target);
    event.target.reset();
    info(`已创建 ${target} 年副本。`);
  } catch (error) { info(error.message); }
});

refresh();
fit();
