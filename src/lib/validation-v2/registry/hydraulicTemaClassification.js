export const HydraulicTemaClass = Object.freeze({ PRESSURE: 'PRESSURE', GRAVITY: 'GRAVITY', SPECIAL: 'SPECIAL' });
export const GRAVITY_LINE_TEMAS = Object.freeze(['AF','AFO','DR','I2D','I2I','I2O','OV','OVF','OVI','OVKU','OVO','OVR','OVS','SP','SPGRÅ','SPI','SPO']);
export const PRESSURE_LINE_TEMAS = Object.freeze(['AFP','I2P','OVP','SPP','VL','VLBO','VLI','VLK','VLP','VLSPR','VLT','VLU']);
export const SDR_MATERIAL_FAMILY = Object.freeze(['PE','PE32','PE50','PE80','PE100','PE100-RC-PP0','PEH','PEH_PEM','PEL','PEM','PERC','PVC','PVC-O','PVC-U']);
// Every polymer code in the approved Material catalogue (thermoplastics, generic
// PLAST and glass-reinforced polyester). Ringstivhet and the M06 pressure-class
// material check share this one family.
export const PLASTIC_MATERIAL_FAMILY = Object.freeze(['ABS','GRP','GSE','GUP','PE','PE32','PE50','PE80','PE100','PE100-RC-PP0','PEH','PEH_PEM','PEL','PEM','PERC','PLAST','PP','PVC','PVC-O','PVC-U']);
export const RING_STIFFNESS_MATERIAL_FAMILY = PLASTIC_MATERIAL_FAMILY;
// M06: only ductile cast iron is classified by C-class (NS-EN 545, VA/Miljø-blad nr. 16).
// SJ (unspecified) and SJG (grey) cast iron are deliberately not included.
export const DUCTILE_IRON_MATERIAL_FAMILY = Object.freeze(['SJK']);
// Supplementary pressure classes «C» for ductile iron pipes: PFA in bar (NS-EN 545,
// VA/Miljø-blad nr. 16). Not listed in Innmålingsinstruks Vedlegg A, which lists PN only.
export const DUCTILE_IRON_PRESSURE_CLASS_VALUES = Object.freeze(['C20','C25','C30','C40','C50','C64','C100']);
const gravity = new Set(GRAVITY_LINE_TEMAS); const pressure = new Set(PRESSURE_LINE_TEMAS);
const sdrMaterials = new Set(SDR_MATERIAL_FAMILY); const ringStiffnessMaterials = new Set(RING_STIFFNESS_MATERIAL_FAMILY);
const ductileIronMaterials = new Set(DUCTILE_IRON_MATERIAL_FAMILY); const ductileIronClasses = new Set(DUCTILE_IRON_PRESSURE_CLASS_VALUES);
export function classifyHydraulicTema(tema, approvedTemas) {
  if (!approvedTemas.includes(tema)) return null;
  return gravity.has(tema) ? HydraulicTemaClass.GRAVITY : pressure.has(tema) ? HydraulicTemaClass.PRESSURE : HydraulicTemaClass.SPECIAL;
}
export function isSdrMaterial(material) { return sdrMaterials.has(material); }
export function isRingStiffnessMaterial(material) { return ringStiffnessMaterials.has(material); }
export function isDuctileIronMaterial(material) { return ductileIronMaterials.has(material); }
export function isPlasticMaterial(material) { return ringStiffnessMaterials.has(material); }
export function isDuctileIronPressureClass(value) { return ductileIronClasses.has(value); }

/**
 * M06: does a recognised Trykklasse fit the object's Material?
 * C-classes are expected for ductile iron and PN-classes for every other material.
 * Unknown or unresolved Material is not ductile iron. No PN/C conversion is made.
 * @returns {null | 'PN_FOR_DUCTILE_IRON' | 'C_CLASS_WITHOUT_DUCTILE_IRON'}
 */
export function pressureClassMaterialMismatch(pressureClass, material, materialValid) {
  const ductile = Boolean(materialValid) && isDuctileIronMaterial(material);
  const cClass = isDuctileIronPressureClass(pressureClass);
  if (ductile && !cClass) return 'PN_FOR_DUCTILE_IRON';
  if (!ductile && cClass) return 'C_CLASS_WITHOUT_DUCTILE_IRON';
  return null;
}
