import type { LocaleKey } from "./en";

export const es: Record<LocaleKey, string> = {
  // Marca y HUD
  "app.title": "Happy High-Rise",
  "app.short_title": "High-Rise",
  "hud.menu": "MENÚ",
  "hud.coins": "Monedas",
  "hud.crystals": "Cristales",
  "hud.add_level": "NUEVO PISO",
  "hud.closed": "CERRADO",
  "hud.stock": "¡SURTIR!",
  "hud.hurry": "APURAR",
  "hud.one_min": "-1 MIN!",
  "hud.vip": "VIP",
  "hud.arrivals": "LLEGADAS",
  "hud.cargo_bay": "ALMACÉN",

  // Menú principal
  "menu.neighbors": "Vecinos",
  "menu.levels": "Pisos",
  "menu.album": "Álbum",
  "menu.store": "Tienda",
  "menu.connect": "Récords",
  "menu.inventory": "Inventario",
  "menu.daily_gift": "Cristales",
  "menu.towertalk": "TowerTalk",
  "menu.missions": "Misiones",
  "menu.achievements": "Logros",
  "menu.quick_jump": "Acceso rápido",
  "menu.settings": "Ajustes",
  "menu.close": "Cerrar",

  // Categorías
  "cat.residential": "Residencial",
  "cat.food": "Comida",
  "cat.service": "Servicio",
  "cat.recreation": "Ocio",
  "cat.retail": "Tienda",
  "cat.entertainment": "Diversión",

  // Inspección
  "tab.neighbors": "VECINOS",
  "tab.decorate": "DECORAR",
  "neighbor.roommates": "COMPAÑEROS",
  "neighbor.couple": "PAREJA",
  "neighbor.unemployed": "Sin trabajo",
  "neighbor.dream_job": "Empleo soñado",
  "neighbor.evict": "Desalojar",
  "neighbor.rename": "Renombrar",
  "shop.restock": "REPONER",
  "shop.auto_stock": "AUTO-STOCK",
  "shop.manager": "Gerente",

  // Tutorial
  "tut.step0": "¡Toca a un Vecino en Llegadas y usa el ascensor!",
  "tut.step1": "Visita Whisker Cafe para contratar o reponer stock.",
  "tut.step2": "¡Toca NUEVO PISO para construir otro nivel!",
  "tut.skip": "SALTAR",

  // Ajustes
  "settings.title": "Ajustes",
  "settings.language": "Idioma",
  "settings.bgm": "Música",
  "settings.sfx": "Efectos",
  "settings.haptics": "Vibración",
  "settings.reduced_motion": "Menos movimiento",
  "settings.battery_saver": "Ahorro batería (30 FPS)",
  "settings.large_text": "Texto grande",
  "settings.news_flash": "Noticias",
  "settings.save_now": "Guardar ahora",
  "settings.export_save": "Exportar",
  "settings.import_save": "Importar",
  "settings.reset_save": "Reiniciar",
  "settings.reset_confirm": "Toca otra vez para borrar tu torre.",
  "settings.about": "Créditos",
  "settings.saved": "¡Torre guardada!",

  // Logros
  "ach.claim": "Reclamar",
  "ach.claimed": "Reclamado",
  "ach.first_ride.title": "Primer viaje",
  "ach.first_ride.desc": "Lleva a 1 Vecino en ascensor.",
  "ach.elevator_10.title": "Gran operador",
  "ach.elevator_10.desc": "Completa 10 entregas en ascensor.",
  "ach.tower_5.title": "Torre alta",
  "ach.tower_5.desc": "Construye 5 pisos sobre Llegadas.",
  "ach.neighbors_6.title": "Buen vecindario",
  "ach.neighbors_6.desc": "Recibe a 6 Vecinos en tu torre.",
  "ach.minigame_5.title": "Anfitrión ágil",
  "ach.minigame_5.desc": "Termina 5 minijuegos de stock.",
  "ach.dream_job.title": "Empleo ideal",
  "ach.dream_job.desc": "Asigna un Vecino a su empleo soñado.",
  "ach.vip_3.title": "Alfombra roja",
  "ach.vip_3.desc": "Entrega a 3 invitados VIP.",
  "ach.coins_10k.title": "Hucha dorada",
  "ach.coins_10k.desc": "Gana 10,000 Monedas en total.",

  // Misiones
  "mission.starter.title": "Cálida bienvenida",
  "mission.starter.desc": "Lleva a {count} Vecino usando el ascensor.",

  // TowerTalk
  "towertalk.title": "TowerTalk",
  "towertalk.welcome": "¡Bienvenido a Happy High-Rise! Hay café caliente en Whisker Cafe.",
  "towertalk.evicted": "{name} hizo sus maletas y se despidió.",
  "towertalk.floor_built": "¡{floor} ya está abierto!",
  "towertalk.new_neighbor": "¡{name} se mudó a {floor}!",

  // Regalo diario y offline
  "daily.title": "Regalo diario",
  "daily.day": "Día {day}",
  "daily.claim": "RECLAMAR",
  "offline.title": "¿Dónde estuviste?",
  "offline.body": "¡Mira! Mientras no estabas, Happy High-Rise ganó... {amount} Monedas",
  "offline.continue": "CONTINUAR",

  // Recompensa
  "bounty.find": "¡Encuentra a {name} por +{crystals} Cristal!",

  // Modal nuevo piso
  "build.title": "NUEVO PISO",
  "build.cost": "Costo: {cost} Monedas",
  "build.choose_type": "Elige tipo de piso",
  "build.residential_desc": "Aloja 2 Vecinos",
  "build.commercial": "Comercial",
  "build.commercial_desc": "Elige categoría",
  "build.build_btn": "CONSTRUIR",
  "build.not_enough": "¡Faltan Monedas!",
  "build.syn_food": "Sinergia: Diversión y Tienda",
  "build.syn_service": "Sinergia: Residencial",
  "build.syn_recreation": "Sinergia: Residencial",
  "build.syn_retail": "Sinergia: Comida",
  "build.syn_entertainment": "Sinergia: Comida",

  // VIP y ascensor
  "vip.arrived_title": "¡Llegó un VIP!",
  "vip.arrived_desc": "{name} espera en Llegadas. ({count}/{max} en vestíbulo)",
  "vip.use_now": "Usar ahora",
  "vip.keep_lobby": "Dejar aquí",
  "vip.big_spender": "Gran Gastador",
  "vip.level_mover": "Constructor VIP",
  "vip.celebrity": "Celebridad",
  "vip.lobby_full": "Vestíbulo VIP lleno (5/5)",
  "vip.confirm_title": "¿Usar VIP aquí?",
  "vip.confirm_desc": "¿Dejar a {name} en P{floor} {floorName}?",
  "vip.use_here": "Usar aquí",
  "vip.keep_riding": "Seguir subiendo",
  "vip.return_lobby": "Volver al vestíbulo",
  "vip.to_lobby_btn": "LOBBY",
  "vip.returned_toast": "VIP volvió a Llegadas",
  "elevator.busy": "Entrega al pasajero actual",

  // Estado
  "status.ok": "OK",
  "status.cancel": "Cancelar",
  "status.save_imported": "¡Partida importada!",
  "status.save_invalid": "Archivo inválido.",
};
