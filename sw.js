const CACHE_NAME = 'ple-cc-quiz-practice-v282';
const GYM_BADGE_REGIONS = ['kanto', 'johto', 'hoenn', 'sinnoh', 'unova', 'kalos', 'alola', 'galar', 'paldea'];
const CHAOS_PURPLE_ASSETS = [
  ...Array.from({ length: 34 }, (_, i) => `./assets/chaos_purple/battle_platforms/plat_${String(i).padStart(3, '0')}.png`),
  ...Array.from({ length: 21 }, (_, i) => `./assets/chaos_purple/items/item_${String(i).padStart(3, '0')}.png`),
  ...Array.from({ length: 53 }, (_, i) => `./assets/chaos_purple/party_icons/poke_${String(i).padStart(3, '0')}.png`),
  ...Array.from({ length: 40 }, (_, i) => `./assets/chaos_purple/sfx/sfx_${String(i + 1).padStart(2, '0')}_000.wav`),
  ...[
    'anime_theme.json', 'gym_battle.json', 'pallet_town.json', 'pokemon_center.json', 'route_1.json', 'title_screen.json',
    'bike_theme.mid', 'crystal_gym.mid', 'dppt_route_201.mid', 'frlg_gym_guitar.mid', 'frlg_gym_leader.mid',
    'frlg_gym_piano.mid', 'frlg_gym_theme_piano.mid', 'frlg_route1_adv.mid', 'goldenrod_city.mid',
    'goldenrod_violin.mid', 'oras_ending.mid', 'pokemon_classic.mid', 'pokemon_snap.mid', 'pokemon_theme_classic.mid',
    'route_100.mid', 'violet_city.mid'
  ].map(file => `./assets/chaos_purple/bgm/${file}`),
  './assets/chaos_purple/battle_bgm_notes.json'
];
const ASSETS = [
  './',
  './index.html',
  ...CHAOS_PURPLE_ASSETS,
  './assets/pokemon-mode.css',
  './assets/pokemon-mode.js',
  './assets/pokemon-evolution.js',
  './assets/pokemon-evolution-data.json',
  './assets/question-history.js', './assets/pokemon-cloud.js',
  './assets/pokemon-center-machine.svg',
  './images/battle_bg/menu_town.webp',
  './images/battle_bg/battle_meadow.webp',
  './images/battle_bg/battle-coastal-bluffs.webp',
  './images/battle_bg/battle-snowy-peaks.webp',
  './images/battle_bg/battle-volcanic-ridge.webp',
  './images/battle_bg/battle-desert-canyon.webp',
  './images/battle_bg/battle-temple-ruins.webp',
  './images/battle_bg/battle-city-at-night.webp',
  ...GYM_BADGE_REGIONS.flatMap(region =>
    Array.from({ length: 8 }, (_, index) => `./images/gym_badges/${region}-${index + 1}.webp`)
  ),
  './quiz-data-offline.js',
  './manifest.json',
  './favicon.svg',
  './favicon.ico',
  './favicon-16x16.png',
  './favicon-32x32.png',
  './apple-touch-icon.png',
  './icon-192.png',
  './icon-512.png',
  './images/countdown/countdown_t24.png',
  './images/battle_bg/bg_meadow.jpg',
  './images/battle_bg/bg_forest.jpg',
  './images/battle_bg/bg_lake.jpg',
  './images/battle_bg/bg_cave.jpg',
  './images/battle_bg/bg_gym.jpg',
  './images/battle_bg/bg_league.jpg',
  './images/battle_bg/ref_town.jpg',
  './images/battle_bg/ref_route.jpg',
  './images/battle_bg/ref_coast.jpg',
  './images/battle_bg/ref_forest.jpg',
  './images/battle_bg/ref_mountain.jpg',
  './images/battle_bg/ref_city.jpg',
  './images/battle_bg/ref_cave.jpg',
  './images/battle_bg/ref_night.jpg',
  './images/battle_bg/ref_sky.jpg',
  './images/battle_bg/ref_ruins.jpg',
  './images/battle_bg/ref_sakura.jpg',
  './images/battle_bg/ref_arena.jpg',
  './images/battle_bg/cities/alola_alola_league.webp',
  './images/battle_bg/cities/alola_heahea_city.webp',
  './images/battle_bg/cities/alola_iki_town.webp',
  './images/battle_bg/cities/alola_konikoni_city.webp',
  './images/battle_bg/cities/alola_malie_city.webp',
  './images/battle_bg/cities/alola_paniola_town.webp',
  './images/battle_bg/cities/alola_seafolk_village.webp',
  './images/battle_bg/cities/alola_tapu_village.webp',
  './images/battle_bg/cities/alola_vast_poni_canyon.webp',
  './images/battle_bg/cities/galar_ballonlea.webp',
  './images/battle_bg/cities/galar_circhester.webp',
  './images/battle_bg/cities/galar_galar_league.webp',
  './images/battle_bg/cities/galar_hammerlocke.webp',
  './images/battle_bg/cities/galar_hulbury.webp',
  './images/battle_bg/cities/galar_motostoke.webp',
  './images/battle_bg/cities/galar_spikemuth.webp',
  './images/battle_bg/cities/galar_stow_on_side.webp',
  './images/battle_bg/cities/galar_turffield.webp',
  './images/battle_bg/cities/hoenn_dewford_town.webp',
  './images/battle_bg/cities/hoenn_fortree_city.webp',
  './images/battle_bg/cities/hoenn_hoenn_league.webp',
  './images/battle_bg/cities/hoenn_lavaridge_town.webp',
  './images/battle_bg/cities/hoenn_mauville_city.webp',
  './images/battle_bg/cities/hoenn_mossdeep_city.webp',
  './images/battle_bg/cities/hoenn_petalburg_city.webp',
  './images/battle_bg/cities/hoenn_rustboro_city.webp',
  './images/battle_bg/cities/hoenn_sootopolis_city.webp',
  './images/battle_bg/cities/johto_azalea_town.webp',
  './images/battle_bg/cities/johto_blackthorn_city.webp',
  './images/battle_bg/cities/johto_cianwood_city.webp',
  './images/battle_bg/cities/johto_ecruteak_city.webp',
  './images/battle_bg/cities/johto_goldenrod_city.webp',
  './images/battle_bg/cities/johto_johto_league.webp',
  './images/battle_bg/cities/johto_mahogany_town.webp',
  './images/battle_bg/cities/johto_olivine_city.webp',
  './images/battle_bg/cities/johto_violet_city.webp',
  './images/battle_bg/cities/kalos_anistar_city.webp',
  './images/battle_bg/cities/kalos_coumarine_city.webp',
  './images/battle_bg/cities/kalos_cyllage_city.webp',
  './images/battle_bg/cities/kalos_kalos_league.webp',
  './images/battle_bg/cities/kalos_laverre_city.webp',
  './images/battle_bg/cities/kalos_lumiose_city.webp',
  './images/battle_bg/cities/kalos_santalune_city.webp',
  './images/battle_bg/cities/kalos_shalour_city.webp',
  './images/battle_bg/cities/kalos_snowbelle_city.webp',
  './images/battle_bg/cities/kanto_celadon_city.webp',
  './images/battle_bg/cities/kanto_cerulean_city.webp',
  './images/battle_bg/cities/kanto_cinnabar_island.webp',
  './images/battle_bg/cities/kanto_fuchsia_city.webp',
  './images/battle_bg/cities/kanto_kanto_league.webp',
  './images/battle_bg/cities/kanto_pewter_city.webp',
  './images/battle_bg/cities/kanto_saffron_city.webp',
  './images/battle_bg/cities/kanto_vermilion_city.webp',
  './images/battle_bg/cities/kanto_viridian_city.webp',
  './images/battle_bg/cities/paldea_alfornada.webp',
  './images/battle_bg/cities/paldea_artazon.webp',
  './images/battle_bg/cities/paldea_cascarrafa.webp',
  './images/battle_bg/cities/paldea_cortondo.webp',
  './images/battle_bg/cities/paldea_glaseado.webp',
  './images/battle_bg/cities/paldea_levincia.webp',
  './images/battle_bg/cities/paldea_medali.webp',
  './images/battle_bg/cities/paldea_montenevera.webp',
  './images/battle_bg/cities/paldea_paldea_league.webp',
  './images/battle_bg/cities/sinnoh_canalave_city.webp',
  './images/battle_bg/cities/sinnoh_eterna_city.webp',
  './images/battle_bg/cities/sinnoh_hearthome_city.webp',
  './images/battle_bg/cities/sinnoh_oreburgh_city.webp',
  './images/battle_bg/cities/sinnoh_pastoria_city.webp',
  './images/battle_bg/cities/sinnoh_sinnoh_league.webp',
  './images/battle_bg/cities/sinnoh_snowpoint_city.webp',
  './images/battle_bg/cities/sinnoh_sunyshore_city.webp',
  './images/battle_bg/cities/sinnoh_veilstone_city.webp',
  './images/battle_bg/cities/unova_castelia_city.webp',
  './images/battle_bg/cities/unova_driftveil_city.webp',
  './images/battle_bg/cities/unova_icirrus_city.webp',
  './images/battle_bg/cities/unova_mistralton_city.webp',
  './images/battle_bg/cities/unova_nacrene_city.webp',
  './images/battle_bg/cities/unova_nimbasa_city.webp',
  './images/battle_bg/cities/unova_opelucid_city.webp',
  './images/battle_bg/cities/unova_striaton_city.webp',
  './images/battle_bg/cities/unova_unova_league.webp',
  './images/battle_bg/arenas/arena_autumn_maple_courtyard.webp',
  './images/battle_bg/arenas/arena_champion_league.webp',
  './images/battle_bg/arenas/arena_crystal_cave.webp',
  './images/battle_bg/arenas/arena_cyberpunk_alley.webp',
  './images/battle_bg/arenas/arena_daytime_city_plaza.webp',
  './images/battle_bg/arenas/arena_dragon_sanctuary.webp',
  './images/battle_bg/arenas/arena_electric_gym.webp',
  './images/battle_bg/arenas/arena_emerald_forest.webp',
  './images/battle_bg/arenas/arena_fairy_mushroom_forest.webp',
  './images/battle_bg/arenas/arena_frozen_ice_cavern.webp',
  './images/battle_bg/arenas/arena_harbor_seaport.webp',
  './images/battle_bg/arenas/arena_haunted_dusk_ruins.webp',
  './images/battle_bg/arenas/arena_indoor_gym.webp',
  './images/battle_bg/arenas/arena_lakeside_pier.webp',
  './images/battle_bg/arenas/arena_martial_dojo.webp',
  './images/battle_bg/arenas/arena_psychic_observatory.webp',
  './images/battle_bg/arenas/arena_rainforest_canopy.webp',
  './images/battle_bg/arenas/arena_sakura_shrine.webp',
  './images/battle_bg/arenas/arena_shadow_coliseum.webp',
  './images/battle_bg/arenas/arena_sky_plateau_windmills.webp',
  './images/battle_bg/arenas/arena_steampunk_foundry.webp',
  './images/battle_bg/arenas/arena_tropical_coral_lagoon.webp',
  './images/battle_bg/arenas/arena_volcanic_caldera.webp',
  './images/battle_bg/arenas/arena_wyndon_championship.webp',
  './assets/vfx/showdown-anims.json',
  './assets/pokedex-stats.json',
  './assets/audio/sfx/manifest.json',
  './assets/audio/sfx/launch.wav',
  './assets/audio/sfx/hit.wav',
  './assets/audio/sfx/crit.wav',
  './assets/audio/sfx/faint.wav',
  './assets/audio/sfx/victory.wav',
  './assets/audio/sfx/heal.wav',
  './assets/audio/sfx/ball_absorb.wav',
  './assets/audio/sfx/ball_shake.wav',
  './assets/audio/sfx/ball_caught.wav',
  './assets/audio/sfx/ball_break.wav',
  './assets/audio/sfx/wrong.wav',
  './assets/bgm/battle_bgm.json',
  './assets/bgm/gym_battle.json',
  './assets/bgm/pokemon_center.json',
  './assets/bgm/pallet_town.json',
  './assets/bgm/route_1.json',
  './assets/bgm/title_screen.json',
  './assets/bgm/anime_theme.json',
  './assets/bgm/violet_city.json',
  './assets/bgm/goldenrod_city.json',
  './assets/bgm/bike_theme.json',
  './assets/bgm/frlg_gym_leader.json',
  './assets/bgm/pokemon_snap.json',
  './assets/bgm/route_100.json',
  './assets/bgm/frlg_gym_guitar.json',
  './assets/bgm/goldenrod_violin.json',
  './assets/bgm/crystal_gym.json',
  './assets/bgm/frlg_gym_piano.json',
  './assets/bgm/oras_ending.json',
  './assets/bgm/dppt_route_201.json',
  './assets/bgm/pokemon_classic.json',
  './assets/bgm/frlg_gym_theme_piano.json',
  './assets/bgm/frlg_route1_adv.json',
  './assets/bgm/pokemon_theme_classic.json',
  './vendor/katex/katex.min.css',
  './vendor/katex/katex.min.js',
  './vendor/katex/auto-render.min.js'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)).catch((err) => {
      console.warn('[SW] Cache addAll warning:', err);
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key.startsWith('ple-cc-quiz-practice-v') && key !== CACHE_NAME) {
            console.log('[SW] Deleting old cache:', key);
            return caches.delete(key);
          }
        })
      );
    })
  );
  self.clients.claim();
});

// Network-First for HTML and JS to ensure fresh Google Sheet data
self.addEventListener('fetch', (e) => {
  const request = e.request;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope) ||
      request.cache === 'no-store' || request.headers.has('Range')) return;
  const url = new URL(request.url);
  const isCodeOrData = url.pathname.endsWith('.html') || url.pathname.endsWith('.js') || url.pathname.endsWith('/') || url.pathname.endsWith('.json');

  if (isCodeOrData) {
    e.respondWith(
      fetch(request, { cache: 'no-cache' })
        .then((networkRes) => {
          if (networkRes && networkRes.status === 200) {
            try {
              const resClone = networkRes.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(e.request, resClone).catch(() => {}));
            } catch (_) {}
          }
          return networkRes;
        })
        .catch(() => caches.match(e.request, { ignoreSearch: true }))
    );
  } else {
    // Cache-First for static assets/images
    e.respondWith(
      caches.match(e.request, { ignoreSearch: true }).then((res) => {
        return res || fetch(e.request);
      })
    );
  }
});
