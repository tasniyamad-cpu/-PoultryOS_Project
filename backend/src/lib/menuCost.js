const prisma = require('../db')

// =====================================================
// ต้นทุนเมนูต่อ 1 หน่วย (สคีมา 16 ตาราง)
//
//   1) ถ้าแอดมินตั้ง menus.cost > 0 ใช้ค่านั้นก่อน
//   2) ไม่งั้นคิดจากสูตร recipes (menu_id -> ingredient_id)
//        - ส่วนผสมเป็นวัตถุดิบดิบ (kind = raw)       : qty x cost_per_unit
//        - ส่วนผสมเป็นของเตรียม/ของหมัก (prepared)    : qty x (ต้นทุนจากสูตรของมันเอง)
//          สูตรของของเตรียม = recipes ที่ output_material_id = ของเตรียมนั้น
//
// (เดิมใช้ตาราง menu_recipe / prep_recipe ซึ่งไม่มีในสคีมา 16 ตารางแล้ว จึง error)
// =====================================================
async function menuCostPerUnit(menuId, cache = new Map()) {
  if (cache.has(menuId)) return cache.get(menuId)

  const menu = await prisma.menu.findUnique({
    where: { id: menuId },
    select: { cost: true },
  })

  if (menu && Number(menu.cost) > 0) {
    const fixed = Number(menu.cost)
    cache.set(menuId, fixed)
    return fixed
  }

  const recipe = await prisma.recipe.findMany({
    where: { menuId },
    include: { ingredient: true },
  })

  let cost = 0

  for (const row of recipe) {
    const ing = row.ingredient
    if (!ing) continue

    if (ing.kind === 'prepared') {
      const prepRecipe = await prisma.recipe.findMany({
        where: { outputMaterialId: ing.id },
        include: { ingredient: true },
      })

      let prepCost = 0
      for (const p of prepRecipe) {
        prepCost += Number(p.qtyPerUnit || 0) * Number(p.ingredient?.costPerUnit || 0)
      }

      // ของเตรียมที่ไม่มีสูตร -> ใช้ cost_per_unit ของมันเอง
      if (prepRecipe.length === 0) prepCost = Number(ing.costPerUnit || 0)

      cost += Number(row.qtyPerUnit || 0) * prepCost
    } else {
      cost += Number(row.qtyPerUnit || 0) * Number(ing.costPerUnit || 0)
    }
  }

  cache.set(menuId, cost)
  return cost
}

module.exports = { menuCostPerUnit }
