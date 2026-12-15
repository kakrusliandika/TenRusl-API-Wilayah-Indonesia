/** TenRusl — distribution tree, not a runtime health dependency. */
import { TENRUSL_LEVELS, tenruslValidateDataset, tenruslOpenStage, tenruslParseArgs, tenruslReadDataset, tenruslWriteText, tenruslJson } from './normalize-ids.mjs';
import { tenruslIsMain, tenruslRunCli } from './normalize-names.mjs';
export function tenruslBuildTree(tenruslData) {
  tenruslValidateDataset(tenruslData);
  const tenruslMaps = Object.create(null);
  const tenruslRoots = [];
  for (const [tenruslIndex, tenruslLevel] of TENRUSL_LEVELS.entries()) {
    const tenruslMap = new Map(); tenruslMaps[tenruslLevel] = tenruslMap;
    const tenruslParent = TENRUSL_LEVELS[tenruslIndex - 1];
    for (const tenruslRow of tenruslData[tenruslLevel]) {
      const tenruslNode = { id: tenruslRow.id, kode_kemendagri: tenruslRow.kode_kemendagri, kode_bps: tenruslRow.kode_bps, nama: tenruslRow.nama, nama_singkat_lain: tenruslRow.nama_singkat_lain, provinsi_id: tenruslRow.provinsi_id, ...(tenruslRow.kabupaten_id ? { kabupaten_id: tenruslRow.kabupaten_id } : {}), ...(tenruslRow.kecamatan_id ? { kecamatan_id: tenruslRow.kecamatan_id } : {}) };
      if (Object.hasOwn(tenruslRow, 'jenis')) tenruslNode.jenis = tenruslRow.jenis;
      tenruslNode.level = tenruslLevel;
      if (tenruslLevel === 'kelurahan') tenruslNode.kode_pos = tenruslRow.kode_pos;
      else tenruslNode.children = [];
      tenruslMap.set(tenruslRow.id, tenruslNode);
      if (tenruslParent) tenruslMaps[tenruslParent].get(tenruslRow[`${tenruslParent}_id`]).children.push(tenruslNode);
      else tenruslRoots.push(tenruslNode);
    }
  }
  return tenruslRoots;
}
export function tenruslTreeText(tenruslData) { return tenruslJson(tenruslBuildTree(tenruslData)); }
export function tenruslGenerateTree(tenruslStage, tenruslData = tenruslReadDataset(tenruslStage.normalized)) {
  const tenruslTarget = tenruslOpenStage(tenruslStage.root);
  tenruslWriteText(tenruslTarget.release, 'tree.json', tenruslTreeText(tenruslData));
}
if (tenruslIsMain(import.meta.url)) tenruslRunCli(() => {
  tenruslGenerateTree(tenruslOpenStage(tenruslParseArgs(['stage']).stage)); console.log('TenRusl PASS: tree generated');
});
