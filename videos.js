// Banco de links de vídeo por ID do MyAnimeList (MAL ID)
// Como descobrir o ID? Basta abrir o anime no NEKO PLAY, o ID aparece logo abaixo do título!
// Você pode colocar links diretos (.mp4 / .m3u8) ou links de embed/iframe de players externos.

const VIDEO_DB = {
  // Exemplo: Solo Leveling (MAL ID: 52299)
  52299: {
    1: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4",
    2: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4"
  },
  // Exemplo: Sousou no Frieren (MAL ID: 52991)
  52991: {
    1: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4"
  },
  // Exemplo: One Piece (MAL ID: 21)
  21: {
    1: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/TearsOfSteel.mp4"
  }
};

// Link padrão de fallback caso você ainda não tenha cadastrado o link daquele episódio específico
// Deixe "" (vazio) para exibir o aviso de episódio indisponível, ou coloque um vídeo de demonstração.
const DEFAULT_DEMO_VIDEO = "";
