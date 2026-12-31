const cheerio = require("cheerio");
const cloudscraper = require('cloudscraper');
const constants = require("./selectors")

exports.home = (_, res) => {
    cloudscraper.get(constants.WEBSITE_URL).then((body) => {
        var $ = cheerio.load(body);
        let listItems = $(constants.UL_LIST_EPISODES_HOME);
        var animeList = [];
        listItems.each((_idx, el) => {

            var anime = { title: "", imageUrl: "", url: "", chapterNumber: null, website: constants.WEBSITE_NAME };
            anime.url = constants.WEBSITE_URL + $(el).find("a").attr("href");
            anime.title = $(el).find("h3").text().replace(/\n/g, '');
            anime.imageUrl = constants.WEBSITE_URL + $(el).find("a img").attr("src").replace(constants.RESIZE_IMG, "");

            let titleSplitted = anime.title.split(" ");
            let chapterNumber = titleSplitted[titleSplitted.length - 1];
            if (chapterNumber && chapterNumber.trim() != "") {
                anime.chapterNumber = chapterNumber;
            }
            animeList.push(anime);
        });
        res.send({ data: animeList });
    }, (err) => {
        res.send(err)
    })
}

exports.search = (req, res) => {
    var options = {
        uri: req.body.term, // "https://tioanime.com/directorio?q=" +
        timeout: 10000
    }
    cloudscraper.get(options).then((body) => {
        var $ = cheerio.load(body);
        let listItems = $(constants.UL_LIST_ANIMES);
        var animeList = [];
        var listNavigation = [];

        var buttonsNavigationHTMl = $(constants.DIV_PAGINATION);
        listItems.each((_idx, el) => {
            var anime = { title: "", imageUrl: "", url: "", website: constants.WEBSITE_NAME };
            anime.url = constants.WEBSITE_URL + $(el).find("a").attr("href").trim();
            anime.title = $(el).find("h3").text().trim().replace(/\n/g, '');
            anime.imageUrl = constants.WEBSITE_URL + $(el).find(constants.FIGURE_IMG).attr("src");
            animeList.push(anime);
        });

        buttonsNavigationHTMl.each((_idx, el) => {
            var button = { display: null, url: null };
            let display = $(el).find("a").text().trim().replace(/\n/g, '');
            if (display !== "«" && display !== "»") {
                button.display = display;
                button.url = constants.WEBSITE_URL + $(el).find("a").attr("href");
                listNavigation.push(button);
            }

        });

        res.send({ data: animeList, buttons: listNavigation });
    }, (err) => {
        res.send(err)
    });
}


exports.filterSearch = (req, res) => {
    var options = {
        uri: req.body.url,
        timeout: 10000
    }
    //https://tioanime.com/directorio?genero%5B%5D=ecchi&status=2&sort=recent
    //https://tioanime.com/directorio?year=2025%2C2026&status=2&sort=recent&p=1  this will search just for 2025 year
    // https://tioanime.com/directorio?year=2024%2C2025&status=2&sort=recent&p=9  just 2024
    // https://tioanime.com/directorio?year=2026%2C2027&status=2&sort=recent&p=4 just 2026 
    cloudscraper.get(options).then((body) => {
        var $ = cheerio.load(body);
        let listItems = $(constants.UL_LIST_ANIMES);
        var animeList = [];
        var listNavigation = [];

        var buttonsNavigationHTMl = $("ul.pagination li:not(.active)");
        listItems.each((_idx, el) => {
            var anime = { title: "", imageUrl: "", url: "", website: constants.WEBSITE_NAME };
            anime.url = constants.WEBSITE_URL + $(el).find("a").attr("href").trim();
            anime.title = $(el).find("h3").text().trim().replace(/\n/g, '');
            anime.imageUrl = constants.WEBSITE_URL + $(el).find(constants.FIGURE_IMG).attr("src");
            animeList.push(anime);
        });
        buttonsNavigationHTMl.each((_idx, el) => {
            var button = { display: null, url: null };
            let display = $(el).find("a").text().trim().replace(/\n/g, '');
            if (display !== "«" && display !== "»" && display != "") {
                button.display = display;
                button.url = constants.WEBSITE_URL + $(el).find("a").attr("href");
                listNavigation.push(button);
            }
        });

        res.send({ data: animeList, buttons: listNavigation });
    }, (err) => {
        res.send(err)
    });
}

exports.getAnimeInfo = (req, res) => {
    cloudscraper.get(req.body.animeUrl).then((body) => {
        var $ = cheerio.load(body);
        const animeInfo = { title: "", description: "", imageUrl: "", genreList: [], related: [], chapterList: [], year:null, state: "", website: constants.WEBSITE_NAME }
        animeInfo.title = $("h1").eq(0).text();
        animeInfo.description = $("p.sinopsis").eq(0).text().trim();
        animeInfo.imageUrl = constants.WEBSITE_URL + $("div.thumb img").attr("src");
        animeInfo.year = $("div.meta .year").eq(0).text().trim() || null;
        animeInfo.state = $(".btn-block.status").eq(0).text().trim() || null;
        try {
            const episodeList = JSON.parse(body.split("var episodes = ")[1].split(";")[0]);
            const episodeDates = JSON.parse(body.split("var episodes_details = ")[1].split(";")[0]);

            for (let index = 0; index < episodeList.length; index++) {
                animeInfo.chapterList.push({
                    chapter: "Capítulo " + episodeList[index],
                    date: episodeDates[index],
                    chapterNumber: episodeList[index],
                    chapterUrl: req.body.animeUrl.replace("/anime/", "/ver/") + "-" + episodeList[index]
                });
            }
        } catch (error) {
            console.log(error)
        }

        var relatedAnimeList = $("section.w-history ul li");
        if (relatedAnimeList && relatedAnimeList.length > 0) {
            relatedAnimeList.each((idx, el) => {
                let title = $(el).find("h3").text().trim();
                animeInfo.related.push(
                    {
                        url: constants.WEBSITE_URL + $(el).find("a").attr("href"),
                        name: title
                    });
            });
        }

        var genreListHtml = $("p.genres span");
        genreListHtml.each((_idx, el) => {
            animeInfo.genreList.push({ genre: $(el).text().trim() });
        });

        // animeInfo.chapterList = animeInfo.chapterList.reverse()

        res.send(animeInfo)
    }, (err) => {
        res.send(err)
    })
}

exports.SeeChapter = (req, res) => {
    var options = {
        uri: req.body.animeUrl,
        timeout: 10000
    }
    cloudscraper.get(options).then((body) => {
        var $ = cheerio.load(body);
        const animeInfo = { title: "", date: null, description: null, defaultPlayer: "", servers: [], website: constants.WEBSITE_NAME }
        animeInfo.title = $(".anime-title").text();


        try {

            var breadcrumbHtml = $("div.episodes-nav span");
            breadcrumbHtml.each((idx, el) => {
                if (idx == 2) {
                    animeInfo.animeUrl = constants.WEBSITE_URL + $(el).find("a").attr("href");
                }
            })

            const serverList = JSON.parse(body.split("var videos = ")[1].split(";")[0]);

            for (let index = 0; index < serverList.length; index++) {
                const serverObject = serverList[index];

                animeInfo.servers.push(
                    {
                        "server": serverObject[0],
                        "url": serverObject[1]
                    }
                )
            }
            if (animeInfo.servers && animeInfo.servers.length > 0) {
                animeInfo.defaultPlayer = animeInfo.servers[0].url;
            }
            res.send(animeInfo)
        } catch (error) {
            res.send(animeInfo)
        }

    }, (err) => {
        res.send(err)
    })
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
