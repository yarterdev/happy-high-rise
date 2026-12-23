import type { LocaleKey } from "./en";

export const fr: Record<LocaleKey, string> = {
  // Marque et HUD
  "app.title": "Happy High-Rise",
  "app.short_title": "High-Rise",
  "hud.menu": "MENU",
  "hud.coins": "Pièces",
  "hud.crystals": "Cristaux",
  "hud.add_level": "NOUVEL ÉTAGE",
  "hud.closed": "FERMÉ",
  "hud.stock": "STOCK !",
  "hud.hurry": "HÂTER",
  "hud.one_min": "-1 MIN !",
  "hud.vip": "VIP",
  "hud.arrivals": "ARRIVÉES",
  "hud.cargo_bay": "RÉSERVE",

  // Menu principal
  "menu.neighbors": "Voisins",
  "menu.levels": "Étages",
  "menu.album": "Album",
  "menu.store": "Boutique",
  "menu.connect": "Records",
  "menu.inventory": "Inventaire",
  "menu.daily_gift": "Cristaux",
  "menu.towertalk": "TowerTalk",
  "menu.missions": "Missions",
  "menu.achievements": "Succès",
  "menu.quick_jump": "Accès rapide",
  "menu.settings": "Réglages",
  "menu.close": "Fermer",

  // Catégories
  "cat.residential": "Résidentiel",
  "cat.food": "Café",
  "cat.service": "Service",
  "cat.recreation": "Détente",
  "cat.retail": "Boutique",
  "cat.entertainment": "Loisirs",

  // Inspection
  "tab.neighbors": "VOISINS",
  "tab.decorate": "DÉCORER",
  "neighbor.roommates": "COLOCATAIRES",
  "neighbor.couple": "COUPLE",
  "neighbor.unemployed": "Disponible",
  "neighbor.dream_job": "Métier rêvé",
  "neighbor.evict": "Renvoyer",
  "neighbor.rename": "Renommer",
  "shop.restock": "REMPLIR",
  "shop.auto_stock": "AUTO-STOCK",
  "shop.manager": "Gérant",

  // Tutoriel
  "tut.step0": "Touchez un Voisin aux Arrivées et prenez l'ascenseur !",
  "tut.step1": "Visitez Whisker Cafe pour embaucher ou réapprovisionner.",
  "tut.step2": "Touchez NOUVEL ÉTAGE pour agrandir votre tour !",
  "tut.skip": "PASSER",

  // Réglages
  "settings.title": "Réglages",
  "settings.language": "Langue",
  "settings.bgm": "Musique",
  "settings.sfx": "Effets",
  "settings.haptics": "Vibrations",
  "settings.reduced_motion": "Mouvement réduit",
  "settings.battery_saver": "Éco batterie (30 FPS)",
  "settings.large_text": "Grand texte",
  "settings.news_flash": "Flash info",
  "settings.save_now": "Sauvegarder",
  "settings.export_save": "Exporter",
  "settings.import_save": "Importer",
  "settings.reset_save": "Réinitialiser",
  "settings.reset_confirm": "Touchez encore pour effacer votre tour.",
  "settings.about": "Crédits",
  "settings.saved": "Tour sauvegardée !",

  // Succès
  "ach.claim": "Prendre",
  "ach.claimed": "Reçu",
  "ach.first_ride.title": "Premier trajet",
  "ach.first_ride.desc": "Livrez 1 Voisin par ascenseur.",
  "ach.elevator_10.title": "As du levier",
  "ach.elevator_10.desc": "Effectuez 10 livraisons d'ascenseur.",
  "ach.tower_5.title": "Tour élevée",
  "ach.tower_5.desc": "Construisez 5 étages au-dessus des Arrivées.",
  "ach.neighbors_6.title": "Doux voisinage",
  "ach.neighbors_6.desc": "Accueillez 6 Voisins dans votre tour.",
  "ach.minigame_5.title": "Hôte habile",
  "ach.minigame_5.desc": "Terminez 5 mini-jeux de stock.",
  "ach.dream_job.title": "Accord parfait",
  "ach.dream_job.desc": "Placez un Voisin dans son métier rêvé.",
  "ach.vip_3.title": "Tapis rouge",
  "ach.vip_3.desc": "Déposez 3 invités VIP.",
  "ach.coins_10k.title": "Tirelire d'or",
  "ach.coins_10k.desc": "Gagnez 10 000 Pièces au total.",

  // Missions
  "mission.starter.title": "Accueil chaleureux",
  "mission.starter.desc": "Livrez {count} Voisin avec l'ascenseur.",

  // TowerTalk
  "towertalk.title": "TowerTalk",
  "towertalk.welcome": "Bienvenue à Happy High-Rise ! Le café est chaud au Whisker Cafe.",
  "towertalk.evicted": "{name} a fait ses valises et vous salue.",
  "towertalk.floor_built": "{floor} ouvre ses portes !",
  "towertalk.new_neighbor": "{name} emménage à {floor} !",

  // Cadeau quotidien et hors ligne
  "daily.title": "Cadeau du jour",
  "daily.day": "Jour {day}",
  "daily.claim": "RECEVOIR",
  "offline.title": "Où étiez-vous ?",
  "offline.body": "Pendant votre absence, Happy High-Rise a gagné... {amount} Pièces",
  "offline.continue": "CONTINUER",

  // Chasse
  "bounty.find": "Trouvez {name} pour +{crystals} Cristal !",

  // Fenêtre nouvel étage
  "build.title": "NOUVEL ÉTAGE",
  "build.cost": "Coût : {cost} Pièces",
  "build.choose_type": "Choisissez un étage",
  "build.residential_desc": "Loge 2 Voisins",
  "build.commercial": "Commerce",
  "build.commercial_desc": "Choisir catégorie",
  "build.build_btn": "BÂTIR",
  "build.not_enough": "Pas assez de Pièces !",
  "build.syn_food": "Synergie : Loisirs & Boutique",
  "build.syn_service": "Synergie : Résidentiel",
  "build.syn_recreation": "Synergie : Résidentiel",
  "build.syn_retail": "Synergie : Café",
  "build.syn_entertainment": "Synergie : Café",

  // VIP et ascenseur
  "vip.arrived_title": "VIP arrivé !",
  "vip.arrived_desc": "{name} attend aux Arrivées. ({count}/{max} au hall)",
  "vip.use_now": "Utiliser",
  "vip.keep_lobby": "Garder au hall",
  "vip.big_spender": "Grand Dépensier",
  "vip.level_mover": "Bâtisseur VIP",
  "vip.celebrity": "Célébrité",
  "vip.lobby_full": "Hall VIP plein (5/5)",
  "vip.confirm_title": "Utiliser le VIP ?",
  "vip.confirm_desc": "Déposer {name} à É{floor} {floorName} ?",
  "vip.use_here": "Utiliser ici",
  "vip.keep_riding": "Continuer",
  "vip.return_lobby": "Retour au hall",
  "vip.to_lobby_btn": "HALL",
  "vip.returned_toast": "VIP retourné aux Arrivées",
  "elevator.busy": "Livrez d'abord le passager",

  // État
  "status.ok": "OK",
  "status.cancel": "Annuler",
  "status.save_imported": "Sauvegarde importée !",
  "status.save_invalid": "Fichier invalide.",
};
