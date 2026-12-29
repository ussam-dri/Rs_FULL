import { describe, expect, it } from "vitest";
import { menuEditSchema } from "@/lib/menu-editor";
import { menuImagePath } from "@/lib/menu-images";
const id="40000000-0000-0000-0000-000000000001";
const draft=()=>({item:{name_fr:"Plat",name_en:"",name_ar:"",description_fr:"",description_en:"",description_ar:"",price:35,image_url:""},variants:[],groups:[{id,name_fr:"Sauce",min_select:1,max_select:1,sort_order:0,options:[{id,name_fr:"BBQ",name_en:"",name_ar:"",price:0,is_available:true,sort_order:0}]}]});
describe("menu edits",()=>{
 it("accepts a dish with positive price and available required choice",()=>{expect(menuEditSchema.safeParse(draft()).success).toBe(true);});
 it("retains existing menu CDN pictures",()=>{const d=draft();d.item.image_url=`/__l5e/assets-v1/${id}/${id}.webp`;expect(menuEditSchema.safeParse(d).success).toBe(true);});
 it("rejects negative prices",()=>{const d=draft();d.item.price=-1;expect(menuEditSchema.safeParse(d).success).toBe(false);});
 it("rejects empty prices instead of saving zero",()=>{const d=draft();d.item.price=NaN;expect(menuEditSchema.safeParse(d).success).toBe(false);});
 it("rejects unavailable required choices",()=>{const d=draft();d.groups[0]!.options[0]!.is_available=false;expect(menuEditSchema.safeParse(d).success).toBe(false);});
 it("rejects minimum above maximum",()=>{const d=draft();d.groups[0]!.max_select=0;expect(menuEditSchema.safeParse(d).success).toBe(false);});
 it("permits optional groups without selections",()=>{const d=draft();d.groups[0]!.min_select=0;expect(menuEditSchema.safeParse(d).success).toBe(true);});
 it("does not resolve other buckets or traversal paths",()=>{expect(menuImagePath("storage:../profile-images/private.png")).toBeNull();expect(menuImagePath(`storage:${id}/${id}.png`)).toBe(`${id}/${id}.png`);});
});
