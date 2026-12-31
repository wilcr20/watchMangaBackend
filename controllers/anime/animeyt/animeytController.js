const cheerio = require("cheerio");
const constants = require("./selectors")
const axios = require('axios');

exports.home = async (_, res) => {
    try {
        const { gotScraping } = await import('got-scraping');

        const response = await gotScraping({
            url: constants.WEBSITE_URL,
            method: 'GET',
            timeout: { request: 10000 }
        });

        const body = response.body;
        const $ = cheerio.load(body);

        let listItems = $(constants.DIV_LIST_HOME);
        var animeList = [];

        listItems.each((_idx, el) => {
            var anime = { title: "", imageUrl: "", url: "", chapterNumber: null, website: constants.WEBSITE_NAME };
            anime.url = $(el).find("a").eq(0).attr("href")?.trim();
            anime.title = $(el).find("h3").text()?.trim();
            anime.chapterNumber = $(el).find("span.aniyt-card-code").text()?.trim().replace('EP ', '');
            anime.imageUrl = $(el).find("img").attr("data-srcset")?.split(",")[0] || null;
            animeList.push(anime);
        });

        if (animeList.length > 0) {
            res.send({ data: animeList, count: animeList.length });
        } else {
            res.status(404).send({ message: "No se encontraron animes." });
        }
    }
    catch (error) {
        res.status(error.response?.statusCode || 500).send({
            message: error.message,
            status: error.response?.statusCode
        });
    }
}


exports.getAnimeInfo = async (req, res) => {

    try {
        const { gotScraping } = await import('got-scraping');

        const response = await gotScraping({
            url: req.body.animeUrl,
            method: 'GET',
            timeout: { request: 10000 }
        });
        const body = response.body;
        const $ = cheerio.load(body);

        const animeInfo = { title: "", description: "", imageUrl: "", genreList: [], chapterList: [], year: null, state: "", website: constants.WEBSITE_NAME }
        animeInfo.title = $("h1.aniyt-series-title-line").eq(0).text();
        animeInfo.description = $(".aniyt-detail-synopsis").eq(0).text().trim();
        animeInfo.imageUrl = $(".aniyt-detail-poster img").attr("data-src");
        animeInfo.state = $(".is-status").eq(0).text().trim() || null;
        animeInfo.year = $(".is-cycle").eq(0).text().trim() || null;
        var chapterListHtml = $(".aniyt-episode-grid article");
        chapterListHtml.each((_idx, el) => {
            animeInfo.chapterList.push({
                chapter: $(el).find(".aniyt-episode-body a").text().trim(),
                date: $(el).find(".aniyt-episode-card-meta time").text().trim(),
                chapterNumber: chapterListHtml.length - _idx,
                chapterUrl: $(el).find(".aniyt-episode-body a").attr("href")
            });
        });

        $('dl.aniyt-meta-list dt:contains("Géneros")')
            .next('dd')
            .find('a')
            .each((_i, element) => {
                animeInfo.genreList.push( { genre: $(element).text().trim()});
            });

        if (animeInfo) { 
            res.send( animeInfo );
        }
    }
    catch (error) {
        res.send(error);
    }


}

exports.SeeChapter = async (req, res) => {

    try {
        const { gotScraping } = await import('got-scraping');

        const response = await gotScraping({
            url: req.body.animeUrl,
            method: 'GET',
            timeout: { request: 10000 }
        });
        const body = response.body;
        const $ = cheerio.load(body);

        const animeInfo = { title: "", date: "", description: "", defaultPlayer: "", animeUrl: "", servers: [], website: constants.WEBSITE_NAME }

        animeInfo.description = $(".aniyt-watch-synopsis-scroll").find('p').eq(0).text().trim();
        animeInfo.date = null;
        animeInfo.title = $('h1.aniyt-watch-post-title').text().trim();
        animeInfo.animeUrl = $('.aniyt-watch-series-poster').attr('href')?.replace("#episodios", "") || "";

        var iframeUrl = $(".aniyt-player-stage").find('iframe').eq(0).attr('data-src') || null;
        animeInfo.servers.push(
            {
                "server": 'Defaut',
                "url": iframeUrl
            }
        )

        if (animeInfo.servers && animeInfo.servers.length > 0) {
            animeInfo.defaultPlayer = animeInfo.servers[0].url;
        }

        if (animeInfo) {
            res.send(animeInfo );
        }
    }
    catch (error) {
        res.send(error);
    }


}

exports.search = async (req, res) => {
    try {
        const { gotScraping } = await import('got-scraping');

        const response = await gotScraping({
            url: req.body.term,
            method: 'GET',
            timeout: { request: 10000 }
        });
        const body = response.body;
        const $ = cheerio.load(body);

        let listItems = $(constants.DIV_LIST_ANIMES);
        var animeList = [];
        var listNavigation = [];
        listItems.each((_idx, el) => {
            var anime = { title: "", imageUrl: "", url: "", website: constants.WEBSITE_NAME };
            anime.url = $(el).find(".aniyt-anime-body a").attr("href").trim();
            anime.title = $(el).find(".aniyt-anime-body a").text().trim();
            anime.imageUrl = $(el).find(".aniyt-anime-poster img").attr("srcset").split(',')[0] || null;
            animeList.push(anime);
        });

        var buttonsNavigationHTMl = $(".nav-links .page-numbers");
        buttonsNavigationHTMl.each((_idx, el) => {
            var button = { display: null, url: null };
            button.display = $(el).text().trim().replace(/\n/g, '');
            button.url = $(el).attr("href");
            listNavigation.push(button);

        });

        res.send({ data: animeList, buttons: listNavigation });
    }
    catch (error) {
        res.send(error);
    }

}


exports.directory = async (req, res) => {

    try {
        const { gotScraping } = await import('got-scraping');

        const response = await gotScraping({
            url: req.body.url,
            method: 'GET',
            timeout: { request: 10000 }
        });
        const body = response.body;
        const $ = cheerio.load(body);

        var listNavigation = [];

        let listItems = $(constants.DIV_LIST_ANIMES);
        var animeList = [];

        listItems.each((_idx, el) => {
            var anime = { title: "", imageUrl: "", url: "", website: constants.WEBSITE_NAME };
            anime.url = $(el).find("a").attr("href")?.trim();
            anime.title = $(el).find(".aniyt-anime-body h3").text()?.trim().replace(/\n/g, '');
            anime.imageUrl = $(el).find("img").attr("data-src");
            animeList.push(anime);
        });

        var buttonsNavigationHTMl = $(".nav-links .page-numbers");
        buttonsNavigationHTMl.each((_idx, el) => {
            var button = { display: null, url: null };
            button.display = $(el).text().trim().replace(/\n/g, '');
            button.url = $(el).attr("href");
            listNavigation.push(button);
        });

        res.send({ data: animeList, buttons: listNavigation });
    }
    catch (error) {
        res.send(error);
    }

}


exports.filterSearch = async (req, res) => {
    try {
        const { gotScraping } = await import('got-scraping');

        const response = await gotScraping({
            url: req.body.url,
            method: 'GET',
            timeout: { request: 10000 }
        });
        const body = response.body;
        const $ = cheerio.load(body);


        let listItems = $(constants.DIV_LIST_ANIMES);
        var animeList = [];
        var listNavigation = [];

        listItems.each((_idx, el) => {
            var anime = { title: "", imageUrl: "", url: "", website: constants.WEBSITE_NAME };
            anime.url = $(el).find("a").attr("href")?.trim();
            anime.title = $(el).find(".aniyt-anime-body h3").text()?.trim().replace(/\n/g, '');
            anime.imageUrl = $(el).find("img").attr("data-src");
            animeList.push(anime);

        });
        var buttonsNavigationHTMl = $(".nav-links .page-numbers");
        buttonsNavigationHTMl.each((_idx, el) => {
            var button = { display: null, url: null };
            button.display = $(el).text().trim().replace(/\n/g, '');
            button.url = $(el).attr("href");
            listNavigation.push(button);

        });
        res.send({ data: animeList, buttons: listNavigation });
    }
    catch (error) {
        res.send(error);
    }

}

const DEAD_KEYWORDS = [
    'not found',
    '404 error',
    'error 404',
    'page not found',
    'no longer available',
    'is not available',
    'content unavailable',
    'cannot be found',
    'could not be found',
    'file was deleted',
    'file has been deleted',
    'video has been removed',
    'video was removed',
    'video has been deleted',
    'removed due to copyright',
    'copyright infringement',
    'dmca',
    'terms of service violation',
    'violating our terms',
    'blocked due to',
    'taken down',
    'video is not available',
    'the video has been blocked',
    'video has been blocked',
    'author of this video',
    'not found or is blocked',
    'file does not exist',
    'no such file',
    'media not found',
    'this video is private',
    'video is restricted',
    'sorry, this video',
    'we are unable to find',
    'expired or deleted',
    'no encontrado',
    'página no encontrada',
    'el archivo fue eliminado',
    'el video fue eliminado',
    'ha sido eliminado',
    'ya no está disponible',
    'no está disponible',
    'contenido no disponible',
    'derechos de autor',
    'infringir los términos',
    'archivo no existe',
    'autor de este video',
    'no encontrado o bloqueado',
    // --- Ruso (Ok.ru, VK, Mail.ru) ---
    'не найден или заблокирован',
    'видео не найдено',
    'видео было удалено',
    'доступ к видео ограничен',
    'автор данного видео',
    'удалено за нарушение',
    // --- Específicos de hqq.to / Netu ---
    'the requested url was not found on this server'
];

// Función auxiliar para decodificar \uXXXX (típico en JSON incrustado de Ok.ru)
function decodeUnicodeEscapes(str) {
    return str.replace(/\\u([0-9a-fA-F]{4})/g, (_, grp) =>
        String.fromCharCode(parseInt(grp, 16))
    );
}

async function checkSingleServer(server) {
  try {
    // 1. Netu / hqq.to: requiere JS/Adscore para cargar el reproductor -> directo a null (neutro)
    if (
      server.url.includes('hqq.to') ||
      server.url.includes('waaw.to') ||
      server.server?.toLowerCase() === 'netu'
    ) {
      return { ...server, isAvailable: null, reason: 'Unverified (JS Player)' };
    }

    const response = await fetch(server.url, {
      method: 'GET',
      redirect: 'follow',
      signal: AbortSignal.timeout(5000), // 5 segundos para hosts lentos como uqload
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'es-ES,es;q=0.9,en;q=0.8'
      }
    });

    // 2. Bloqueo anti-bot al backend (ej. Voe con 403) -> neutro (null)
    if (response.status === 403 || response.status === 429) {
      return { ...server, isAvailable: null, reason: `Blocked (${response.status})` };
    }

    // 3. Errores HTTP definitivos (404, 410, 500, etc.) -> caído (false)
    if (!response.ok) {
      return { ...server, isAvailable: false, reason: `HTTP ${response.status}` };
    }

    const html = await response.text();
    const lowerHtml = decodeUnicodeEscapes(html).toLowerCase();

    // 4. Regla específica para Ok.ru (verifica streams reales y mensajes en ruso/inglés)
    if (server.url.includes('ok.ru')) {
      const hasPlayableStream =
        lowerHtml.includes('ondemandhls') ||
        lowerHtml.includes('ondemanddash') ||
        lowerHtml.includes('"videos":[{');
      const hasStubError =
        lowerHtml.includes('vp_video_stub') ||
        lowerHtml.includes('video_stub');

      if (!hasPlayableStream || hasStubError) {
        return { ...server, isAvailable: false, reason: 'Ok.ru Dead/Blocked' };
      }
    }

    // 5. Revisión general de Soft 404 (ingles, español, ruso)
    const isSoft404 = DEAD_KEYWORDS.some(keyword => lowerHtml.includes(keyword));
    if (isSoft404) {
      return { ...server, isAvailable: false, reason: 'Soft 404' };
    }

    return { ...server, isAvailable: true };
  } catch (error) {
    // 6. Timeout -> neutro (null) en lugar de falso caído
    if (error.name === 'TimeoutError' || error.name === 'AbortError') {
      return { ...server, isAvailable: null, reason: 'Timeout' };
    }
    return { ...server, isAvailable: false, reason: error.name || 'Network Error' };
  }
}



exports.checkServers = async (req, res) => {
    const { servers } = req.body; // Espera un array: [{ name: 'Voe', url: '...' }, ...]

    if (!Array.isArray(servers) || servers.length === 0) {
        return res.status(400).json({ error: 'Se requiere un array de servidores' });
    }

    // Ejecuta todas las verificaciones al mismo tiempo
    const results = await Promise.allSettled(
        servers.map(server => checkSingleServer(server))
    );

    const checkedServers = results.map(result => result.value);
    res.json({ data: checkedServers });
};
