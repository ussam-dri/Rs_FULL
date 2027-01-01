import fs from "node:fs";
import path from "node:path";

const menuDir = path.join(process.cwd(), "src", "assets", "menu");
const urlByUuid = {};
for (const f of fs.readdirSync(menuDir).filter((x) => x.endsWith(".asset.json"))) {
  const meta = JSON.parse(fs.readFileSync(path.join(menuDir, f), "utf8"));
  urlByUuid[path.basename(meta.original_filename, ".webp")] = meta.url;
}

// Verified mapping: live item ID -> CSV image UUID
const MAP = {
  // Beldi / Breakfast
  "597f2456-f9a8-4b31-93c3-944779fe3bde": "4984d3ab-47a6-45b1-a28a-c1b6f2a8c253", // Beldi
  "fb8bbf15-30fd-45d5-90a0-3153091b45f8": "4c0605d4-51d2-4161-bfd9-13c441806692", // Healthy Vitalité
  "f6d521c1-532f-4514-acfd-a8828c06face": "64219747-5a53-4f17-ba9b-a2469fdb233f", // Matin Express
  "23d09b77-c6d5-4a75-bd4e-a76deb587908": "31c9aac2-8fb0-4955-9fae-35d13fb02c3e", // Morning
  "969a50d2-084f-42c0-9101-8d97ced8b99f": "280dcc8a-abb3-4bf2-9bbf-9f1599121543", // Saveurs d'Agadir
  "4ec76710-6e63-4d87-b49e-56bf2c6bf555": "b36e35cf-0023-4a8a-ae30-02b11a0cb015", // Tradition Fassi

  // Burgers
  "653f973f-581e-4eed-ba9b-84aaf65204b5": "58281dfe-673c-4e92-8883-4f27816ddea6", // Chicken Fries
  "3172dfa5-392d-4072-aa06-83092c497487": "e3a5f176-b35b-4fec-9844-63578b5444f3", // Double Cheese
  "62e6aa22-b3c8-4758-ab67-489a63201cb0": "6f5db23d-1e71-4283-b3ca-94a4d56dd06d", // Smash Classic
  "902fe8c1-a81c-4ea6-b71c-a8570598b4f2": "bb8da5ba-b700-4f3a-b5dc-40f7f9ea3cae", // Smokey Burger
  "0475d335-b1a0-495a-ae9d-4286a482de56": "c4e349c6-05a0-4c0c-a203-f1ae80813624", // Tandoori Chicken
  "1c650081-0937-4cd0-8d5d-10efd07d89bb": "e2ab4bf0-9d54-43f2-955c-21de2fd2ba00", // Texas

  // Sodas
  "aefc1424-39b2-4213-9d3d-f3d023cec270": "ab052573-669d-4fd3-bb5f-d4ae40bf3f94", // Coca
  "17c35361-2ad0-45c9-a13c-c9f0f9078144": "b1d1906c-9498-4932-97d4-90044332990f", // Coca Zero
  "ad95ab8b-78d7-45cf-a645-8a7ab6bf6218": "42a51555-7e8c-4da8-8744-e2f510c8ab3e", // Hawaï
  "aefc135f-eeda-4bcb-83b7-417916efe045": "ab03d5cc-52c4-408f-a0e1-73114709e50e", // Poms
  "72745a14-519a-4b13-9e61-05453f41624f": "357928de-c20c-40d8-beb9-4a6f183ef398", // Schweppes citron
  "3eab21de-62ff-4b8e-af01-96f5babcc331": "53384610-3e3b-4f71-a080-7203fb3f5935", // Schweppes tonic
  "2bae79a5-3501-4612-9480-53a07a1bf4fc": "42a51555-7e8c-4da8-8744-e2f510c8ab3e", // Sprite

  // Couscous
  "f3b79a3c-4237-4982-a659-c0d112f87af4": "6454f867-d761-49af-bba6-f5ac238684f5", // Couscous poulet
  "78106295-23b6-479d-bf1c-3c54c7358f6f": "b861f480-65f3-4f79-888b-3594b1aeee59", // Couscous viande

  // Breakfast à la carte
  "33dfda7b-4eda-452e-bbb7-cc8c87ad1831": "55f1988f-db27-4ce5-9b76-21a309017f6e", // Amlou
  "0c15286b-885b-41b4-be09-f3df7dd46daf": "0b143e19-ce77-4344-9ce3-9924bbdfa9db", // Café ou thé
  "2a3305fe-4ff2-4093-a1b0-ea3e428bf460": "08904336-46c3-48de-b8ce-7acf36f4be1f", // Croissants (2 pcs)
  "68546499-500c-4d75-a3b9-1cf7640a768e": "e29b8e62-6205-45a3-9a48-270595ebf7c6", // Edam
  "6a479ad7-12e9-4b9b-af6a-d2407736f63b": "69e6b8f0-d1c1-47dd-bc5e-462a6b09c2db", // Guacamole d'avocat
  "12ba3abb-6321-403e-b728-b72aa674c4f6": "fc957196-242d-4778-ab68-138c9f1535fa", // Huile d'olive
  "0933f591-c85b-4ea1-8839-9d867efc28e5": "cb22fb80-b1b1-40d8-9424-07223a6e8e88", // Jambon
  "a8b26472-57f4-4506-996d-a3341d310b39": "9fcc1ced-a158-48a0-8ade-e9dc89d186d2", // Jben
  "b89f675b-54d4-44c1-ae6b-a09552155b7b": "028b7397-c12c-402c-a1cf-64d2618ab414", // Miel
  "03d8bbf8-295c-4b24-8584-35e535fbc795": "3c9f5272-7e25-4a8b-94bf-02bc3a341d80", // Oeufs au plat (3 pcs)
  "af5857cb-0a56-40cc-92cc-e4a095ab7509": "b0ec3bb6-e467-4a8b-9c85-f23e5557a599", // Olives noires
  "f7991107-87d7-4b3d-9ba8-98ee7b608f31": "b684e4c4-0b76-43f7-8568-3b08e4927f04", // Omelette
  "26eec50f-e6d4-409f-b3da-3b061e9b63bc": "16e41f58-c571-4d64-8cbf-20893146b4da", // Pain
  "07edb82e-d733-473a-8f5e-4ca5ecc1dad5": "be11daa5-e5c9-4d3f-8a79-49e5bebbc370", // Toast
  "d837fc49-efdf-46a0-99b5-a7242e9d5ad7": "4c0605d4-51d2-4161-bfd9-13c441806692", // Yaourt chia

  // Hot drinks
  "4f3987d8-c16d-4394-9b2d-a76d61ece705": "a5934e1f-99d5-41c0-a511-4a7980cb30f7", // Affogato
  "10967c96-9c5c-47ee-9f5c-c03c3029db31": "72ec7464-0585-4379-a287-93d44b87bb71", // Americano
  "c6756190-0b08-42f9-bafa-2cedd72bf643": "429ba1fd-1cca-41e7-b8e8-61030813fc42", // Café crème
  "650235e5-83ca-44d2-b39b-18f9a4eec3e2": "309093af-fa03-499a-ae95-27ced40fd9d3", // Cappuccino vanille
  "d50c554a-0f3a-4a9b-bb28-1e89e611ece5": "8b64d17f-ef11-4de7-9e5d-82ac42ba4381", // Chocolat chaud
  "36d7abd6-c39b-4f93-a570-48cd185b60ae": "e79eaa88-0acc-4b10-a849-43c576ea73eb", // Cortado
  "fcf3767b-4d8e-47cd-9757-ba01d2b376c3": "2787ffd6-cc0d-4fc4-ae68-c142ff13a49d", // Double espresso
  "0413e19a-5cb1-4409-a920-038c93c8abf7": "4664b4ef-f8de-426a-8809-0725a5df92fb", // Espresso
  "4ae8776b-3259-494a-a032-32f4659db054": "cf0dd948-3154-4a87-baf1-33021b8be1e9", // Espresso Spanish
  "a14b9786-5919-4d71-9d3d-6c4000ccb2fb": "fc7b3ad5-4107-4a00-a1d8-6810949abe5c", // Latte Spanish
  "5a2a18fc-fd7d-4f1e-811f-8fea2050a55c": "5339e25f-9b75-4d9b-8d10-91a887357604", // Latte vanille
  "3175e271-8372-4e45-bb32-0183e9ae3c6a": "2417b716-57d1-4c39-98a9-9567e25d66da", // Macchiato
  "d42d6ba3-f0b3-4474-ab36-1ed7ddc642fb": "f619061e-552b-4654-b53c-430a4f39b81e", // Ristretto
  "092fca63-202a-4041-96b0-2a079957f87c": "d7c3d8a9-b6f0-4c52-ac23-21cbe952b343", // Thé à la menthe
  "15ecfd8b-da42-486a-97bb-3274a96110e6": "b3e17dcb-f78a-474b-bf05-38fb888dd3f3", // Verveine eau
  "b2a98c42-5cb8-4f8a-afde-62110b2c702a": "1d3ca909-b79f-4403-8468-1a4fb600dfda", // Verveine lait

  // Milkshakes
  "0af10d0e-be1a-49dc-8361-b37a47098b7c": "2963ab54-aa84-4d71-b37c-be9b6229cd59", // Milkshake Avocado
  "4e7409e5-ee6d-4fb6-bc19-a5d16d59126e": "43f9212c-a534-40bb-a346-f5e0b3d6cfe9", // Milkshake Banana
  "28c6373f-df85-450f-a2e8-66c01fbe2294": "57b43bfe-ee73-4c51-a78e-abc49f84017d", // Milkshake Choco
  "1a288b7b-99fe-4717-a91e-9443290f24df": "64a445ce-43ba-4155-9e8c-a8c126b94933", // Milkshake Mango
  "bc5bef45-f30d-41fb-b9e5-0da8c92ce67c": "c816437e-698f-4a9a-9d1f-a24e3c118d7a", // Milkshake Strawberry

  // Mojitos
  "333469de-9fd8-4546-a104-11e9d072904b": "d4d37405-1e56-47bb-a32d-282cc1caad11", // Mojito bleu curaçao
  "72df3ba1-471f-445e-9720-f1206a86afc9": "875fa291-15df-4f7f-ba8a-8d4f86842476", // Mojito classique
  "8e650649-2ba6-4d2f-868c-9562fcb5f8e8": "8cfb88ce-4bbc-4a13-ba72-69a31d383a82", // Mojito fraise
  "176958bd-b55f-4254-a197-7644cd7d2d53": "b3768591-860d-471b-8d34-ae5d4c613006", // Mojito passion

  // Juices & Smoothies
  "1903faa6-7b78-4aa8-8360-4b945205514c": "be4c4ea1-746e-435f-ad5a-78a8bef80c9b", // Ananas orange
  "1b840b48-6ba2-46ef-bebe-df2807999436": "74f98ece-5eb8-4b09-9354-398334e81589", // Avocado Energy
  "2af9e2f7-c919-4ee9-b53a-073952ad8c07": "cc6a35f0-b403-45af-b28e-1d828ba06f2c", // Avocado Nuts
  "eddfc7e8-1dbb-409c-98c7-5298cff8afff": "e5a82825-5c1c-4d77-81f8-91a1690d0361", // Banane orange
  "792e8cd0-e28f-457d-80dc-c5d3a4ade420": "9c1dc36a-14f5-4fc6-ac60-7f80d4354f7a", // Citron gingembre
  "0a605c10-46c2-4d44-b69e-5cae33d633c4": "4d21ce82-168d-468d-b3f9-e6ae18ce221d", // Dar Tropical
  "74ebd064-53ba-4b60-b55b-241275102328": "261acd04-b842-4b91-bcb7-c944144cc72f", // Fraise lait
  "7193d862-3a4f-43b4-a6b9-a1bf6c9bdba3": "2ec8ffb2-8742-4102-a2cb-3d6b919a2ba8", // Fraise menthe citron
  "98364ff6-e5f3-4b24-8b7f-72012ba85031": "39e2ede9-a4b8-4d2e-bd21-43ba91b3b1a7", // Fraise orange
  "3744a84c-f6c5-4049-ab22-ec40969bdafe": "ac0a01fb-7417-4e37-9528-31aa3cf35114", // Havana
  "35dcf336-0f70-4103-8a72-0b32175c28de": "bfc20391-e061-4d50-94cf-d94244384282", // Mango Passion
  "17f7e275-f425-4df3-9b8e-6aa848ff55cf": "c9b57d10-9aca-4f03-94ce-6b71cf1b3db7", // Mangue orange
  "f665a924-b03c-45ca-ad40-f9127e814e7f": "9220ac52-94cf-4c8b-8451-ffb7b0418187", // Orange pressée
  "cde50bce-3413-4a6c-b8ee-cc6815966fd9": "1a9e6d38-318c-46bd-a29e-b9e46c58d873", // Panaché 2 fruits
  "a7f7b691-32de-4380-8c06-bff85f7e1412": "78cd2fd8-d8d0-4bab-92a5-73cd5cebf3bf", // Panaché 3 fruits
  "8849a839-f414-48c6-a17f-c9f3b2ccfb95": "508e7fb4-ccc3-4035-a1fc-d15cb7e2d454", // Panaché 4 fruits
  "30c1d857-541d-40fa-8b52-6edcd444cd5b": "31405bc4-26f6-43bc-a113-96c64f6fb97b", // Pineapple Mint
  "a85b976e-fccb-42c5-849d-2523f020f0bd": "898d47d3-13eb-44ce-8a6e-4bdab8299ea2", // Strawberry Banana

  // Water
  "2689043d-a212-4407-af7b-fb87dcadb55a": "efb6ef51-d6fc-47cb-aceb-d4a714f7cdde", // Eau minérale 1,5 L
  "ef63b1b4-f793-4183-8941-66e6da5cac66": "3c97feba-e488-422c-9cc9-48c17949320d", // Eau minérale 33 cl
  "49242f7e-566c-44b5-94b7-321b31148890": "7f6c7a2e-d047-4a7b-b3ad-aec88b06bef0", // Eau minérale 50 cl
  "20c02fe4-a42e-4299-9df3-454d6bfc2109": "50a1b80c-fde9-45e2-a017-63128f0b193f", // Oulmès 1 L
  "22e54b21-682e-490d-ab70-927e0f25f941": "eb39f11a-3c47-4e5e-b113-85cd027e06f7", // Oulmès 25 cl

  // Moroccan dishes
  "6b61315d-194f-4c67-8590-136a061bdf78": "479bf7d2-d1c3-4fe7-b9ef-ed45acf01894", // Pastilla fruits de mer
  "9f4b90ae-e490-400c-a835-c4073b9956a3": "d779577e-a019-4ff8-8f03-db6058e67dcc", // Pastilla poulet
  "317b56e0-5e30-4121-99b9-6a418c12881c": "7212b4bf-22bc-4c83-99a5-85e984cab8a5", // Tajine boeuf pruneaux amandes
  "63d54c2d-6367-4355-b15d-5bde412b049e": "8fe70fe8-0d04-42e6-82a4-523fe1984bb1", // Tajine bouzroug
  "557bd290-479f-48ed-8f5f-02d99b03551e": "70608b74-6b7e-47d4-bcdf-614f91b5c7a7", // Tajine de boeuf maqfoul
  "3dc632db-617a-47bf-a83f-20e008c5ff65": "2fbdb19b-08bd-4e5e-bd2d-8748c82ebba5", // Tajine fruits de mer
  "de2772d9-4622-4e8c-8fc8-f92312c15280": "7147d28f-f88f-4c81-9da8-3837b7677f13", // Tajine kefta
  "8fbd084a-7369-4ea1-ab8b-5cdcccabaafd": "f469c4d1-6947-40f6-b12e-6c748a695657", // Tajine poulet 1/4

  // Pizzas
  "aa7990af-1be1-4fa8-9fa4-0c4eefe575b6": "a3658361-5f6d-4f50-8fec-66d2b7206bce", // Fermière
  "7fdf6718-52fd-4127-b554-8c26f34baf0e": "b1653143-4b35-4b6a-96d1-db1b13293556", // Half & Half
  "a39fb762-d201-4308-bec5-d8ffd1ea90f9": "a5d44a27-64b3-4f7e-a1e4-166565965f86", // Le Boucher
  "4f0b96e9-6123-44d0-bfd7-cb37b933bfad": "a6c471f5-f9e1-4bab-99ad-019e3254178e", // Mare Bianca
  "998e9eb9-1f46-4a97-a69e-a6cc5136bc81": "c8a3fdca-fe97-4b3a-aceb-d2e1ad7a1efc", // Margherita
  "04cf31b5-37d0-4674-b869-fdeb43ad8fb5": "2b19c896-a425-4266-9af2-1e5ca7f68083", // Napolitaine
  "f759a094-50f2-42e0-8d5f-a86a0c3fabea": "f55b06be-00d7-4cc2-b365-2a2982e2a04b", // Océane
  "f1fa4b0e-bea6-462b-97e8-993d902a0ae7": "9fc8c348-a31d-46ef-a6ab-2d3a8141b3c0", // Pizza au choix
  "901bd2f6-d116-4272-b15d-7314ce5ac69e": "66f7d6f9-0c73-4f6d-8c04-83553e83bf98", // Portofino
  "1eefc265-3762-497d-ba4b-c4c8330139a3": "8ccc10f7-4c61-495d-9c7d-9d4424731ad7", // Quatre fromages
  "dfeaf62a-357c-4601-a92a-6f76af089b45": "f2af1322-489b-4bec-a059-bff2a37b4e30", // Tonno Capers

  // Desserts
  "fcfffd4d-7a7f-4d22-9893-337dcec7e3a3": "0effd026-9a3f-429d-b084-f15053c8d5e8", // Crème brûlée catalane
  "1d0760e1-f1d3-4c5e-8de1-dea3833b7b5b": "5f511876-0ac8-49f2-947d-33a2ea1c291a", // Nougat glacé aux fruits secs
  "ad7ac770-085b-415c-b341-2c7ffe69f0fa": "eb86854f-b7d5-47bd-aca8-6a1a8bc83b7d", // Panna cotta framboise
  "f7a48889-abf1-4136-9198-382a22622e61": "26afd9d3-1686-4f1e-8394-54f02b1f9891", // Salade de fruits à base d'orange

  // Salads
  "a2515500-41d5-4c59-a7bd-0af1ea83faa4": "8e18d8f0-16a3-4835-a7d0-c000cadd174c", // César revisitée
  "205a7eaf-b733-4450-b2c1-93a0aac1256b": "7e5bf600-0082-40a5-aae0-e4b5f9653a69", // Mexican
  "58a86d59-139a-443e-a065-131c6dfdc237": "b817b3aa-d02e-4e82-ae96-46d89cd2475e", // Niçoise maison
  "45ed7773-bd8f-44cc-a533-66b959d6df61": "c9e5478b-5dcc-4ae6-a58a-e897971cc6ce", // Salade Dar Idtnayne
  "0c539c73-9132-4df5-8115-f6778eb23ac5": "f213f23b-fe16-4240-bc4b-f3a1f42da220", // Salade Healthy
  "5a3be4e7-aa2c-4a7a-805d-9fca8943cf98": "f213f23b-fe16-4240-bc4b-f3a1f42da220", // Salade marocaine

  // Tacos
  "7293e02e-3e52-4b9d-bff5-d6392b754f1a": "3cbae31e-5b45-49f3-b720-285b32b6caaf", // Tacos Dar Idtnayne
  "c691b018-444b-4215-a210-8cf6e8bb7d28": "ba4f5732-93c1-482d-a714-e86d84544ec1", // Tacos fruits de mer
  "426c2c56-5384-47b7-8301-d14674c8a07d": "2c594ec1-6fc9-42ec-a1d5-a0790cdb435d", // Tacos poulet
  "589586a8-7de1-413b-b020-8348ed95f2c3": "500aac5a-93a2-42a2-b1a0-d0c1b3766dfd", // Tacos viande hachée
};

const resolved = {};
const sql = ["-- Full menu image mapping for all 117 live items", "begin;"];
for (const [itemId, uuid] of Object.entries(MAP)) {
  const url = urlByUuid[uuid];
  if (!url) throw new Error(`Missing asset URL for UUID ${uuid}`);
  resolved[itemId] = url;
  sql.push(`update public.items set image_url = '${url}' where id = '${itemId}';`);
}
sql.push("commit;");

fs.writeFileSync(path.join(process.cwd(), "docs", "update-menu-images.sql"), sql.join("\n") + "\n", "utf8");

const tsLines = [
  "// Auto-generated fallback mapping of live menu item IDs to bundled /__l5e/ image URLs.",
  "// Used only when an item's image_url in Supabase is null, so manager uploads always win.",
  "export const DEFAULT_MENU_IMAGES: Record<string, string> = {",
  ...Object.entries(resolved).map(([id, url]) => `  "${id}": "${url}",`),
  "};",
  "",
];
fs.writeFileSync(path.join(process.cwd(), "src", "lib", "default-menu-images.ts"), tsLines.join("\n"), "utf8");

console.log(`Generated ${Object.keys(resolved).length} mappings -> docs/update-menu-images.sql & src/lib/default-menu-images.ts`);
