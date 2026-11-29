import { contains, position, validRing } from './geometry.mjs';

export const SAMPLE = {
  '2030': [
    { id: 'cedar', name: '杉木片区', schools: ['杉木小学'], path: [[0.002, 0.003], [0.015, 0.003], [0.014, 0.018], [0.001, 0.02]] },
    { id: 'river', name: '白河片区', schools: ['白河初级中学'], path: [[0.01, 0.002], [0.026, 0.004], [0.025, 0.016], [0.012, 0.016]] },
    { id: 'hill', name: '青丘片区', schools: ['青丘小学', '青丘初级中学'], path: [[0.012, 0.017], [0.025, 0.017], [0.022, 0.027], [0.013, 0.026]] },
  ],
};

const nonempty = value => typeof value === 'string' && value.trim().length > 0 && value.length <= 80;
export const validYear = year => typeof year === 'string' && /^[1-9]\d{3}$/.test(year);

export function validateDistrict(district) {
  if (!district || !nonempty(district.id) || !nonempty(district.name)) throw new Error('片区名称须为 1–80 字。');
  if (!Array.isArray(district.schools) || district.schools.length < 1 || district.schools.length > 20
    || !district.schools.every(nonempty)) throw new Error('每个片区填写 1–20 所学校，每行一所。');
  if (!validRing(district.path)) throw new Error('边界须有 3–200 个不同坐标，按边界顺序填写且不能自交。');
  return district;
}

export function validateData(data) {
  if (!data || Array.isArray(data) || typeof data !== 'object') throw new Error('数据须按年份组织。');
  const years = Object.keys(data);
  if (years.length < 1 || years.length > 20 || !years.every(validYear)) throw new Error('须包含 1–20 个四位年份。');
  for (const districts of Object.values(data)) {
    if (!Array.isArray(districts) || districts.length > 100) throw new Error('每年最多可保存 100 个片区。');
    districts.forEach(validateDistrict);
    if (new Set(districts.map(d => d.id)).size !== districts.length) throw new Error('片区 ID 重复。');
  }
  return data;
}

export function copyYear(data, source, target) {
  if (!validYear(target) || Object.hasOwn(data, target)) throw new Error('请输入尚未使用的四位年份。');
  if (!Object.hasOwn(data, source)) throw new Error('找不到来源年份。');
  return validateData({ ...data, [target]: structuredClone(data[source]) });
}

export function lookup(districts, point) {
  if (!position(point)) throw new Error('请输入有效经纬度。');
  return districts.filter(district => contains(point, district.path));
}
