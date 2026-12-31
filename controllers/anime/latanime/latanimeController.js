const cheerio = require("cheerio");
const cloudscraper = require('cloudscraper');
const constants = require("./selectors")


exports.home = (_, res) => {
    cloudscraper.get(constants.WEBSITE_URL).then((body) => {
        var $ = cheerio.load(body);

        let listItems = $(constants.DIV_LIST_HOME);
        var animeList = [];

        listItems.each((_idx, el) => {
            let type = $(el).find(constants.DIV_TYPE).text();
            if (type != "Próximamente") {
                var anime = { title: "", imageUrl: "", url: "", chapterNumber: null, website: constants.WEBSITE_NAME };
                anime.url = $(el).find("a").attr("href")?.trim();
                let chapterTitle = $(el).find("h3").text()?.trim().replace(/\n/g, '');

                anime.chapterNumber = chapterTitle.split(" - ")[0].replace("Episodio ", "")
                anime.title = chapterTitle.split(" - ")[1]
                anime.imageUrl = $(el).find("img").attr("data-src") || $(el).find("img").attr("src");
                animeList.push(anime);
            }
        });
        res.send({ data: animeList, test: true, html: body });
    }, (err) => {
        res.send(err)
    })
}

exports.getAnimeInfo = (req, res) => {
    cloudscraper.get(req.body.animeUrl).then((body) => {
        var $ = cheerio.load(body);
        const animeInfo = { title: "", description: "", imageUrl: "", genreList: [], related: [], chapterList: [], state: "", website: constants.WEBSITE_NAME }
        animeInfo.title = $("h1.h2").eq(0).text();
        animeInfo.description = $("p.my-2").eq(0).text().trim();
        animeInfo.imageUrl = $("div.ficha-cartel img").attr("src");
        animeInfo.state = $(".btn-estado").eq(0).text().trim() || null;

        var chapterListHtml = $("div.row div a");
        let chapterNumber = 1;
        chapterListHtml.each((_idx, el) => {
            var url = $(el).attr("href");
            if (url.includes("episodio")) {
                let name = $(el).find("img").attr("alt");
                if (name.includes("capitulo")) {
                    name = "Capítulo" + name.split("capitulo")[1];
                }
                animeInfo.chapterList.push({
                    chapter: name,
                    date: null,
                    chapterNumber: chapterNumber,
                    chapterUrl: url
                });
                chapterNumber++;
            }

        });

        var genreListHtml = $("div.my-2 a");
        genreListHtml.each((_idx, el) => {
            var url = $(el).attr("href");
            if (url && url.includes("genero")) {
                animeInfo.genreList.push({ genre: $(el).find("span.chip-genero").text().trim() });
            }
        });

        var relatedAnimeList = $("div.ficha-versiones-lista a");
        if (relatedAnimeList && relatedAnimeList.length > 0) {
            relatedAnimeList.each((idx, el) => {
                let title = $(el).text().trim();
                animeInfo.related.push(
                    {
                        url: $(el).attr("href"),
                        name: title
                    });
            });
        }

        animeInfo.chapterList = animeInfo.chapterList.reverse()

        res.send(animeInfo)
    }, (err) => {
        res.send(err)
    })
}

exports.SeeChapter = (req, res) => {
    cloudscraper.get(req.body.animeUrl).then((body) => {
        var $ = cheerio.load(body);
        const animeInfo = { title: "", date: "", description: "", defaultPlayer: "", servers: [], website: constants.WEBSITE_NAME }

        var serversData = $("ul.cap_repro li");
        var animeInfoData = $("div.container-fluid");

        let controlsHtml = $(animeInfoData).find("div.controles a");
        controlsHtml.each((_idx, el) => {
            var url = $(el).attr("href");
            if (url.includes("/anime/")) {
                animeInfo.animeUrl = url;
            }
        });
        animeInfo.title = $("h1.mojon4").text();

        serversData.each((idx, el) => {
            if (idx > 0) {
                let url = atob($(el).find("a").attr("data-player"));
                let serverName = $(el).find("a").text().trim().replace(/\n/g, '');

                let urlFixed = "";
                if (url) {
                    if ((serverName == "Omega" || serverName == "Lions" || serverName == "Moon")
                        && !url.includes("http") && !url.includes("ok.ru")) {
                        urlFixed = constants.WEBSITE_URL + url;
                    } else if (url.includes("ok.ru") || url.includes("sendvid")) {
                        urlFixed = "https:" + url;
                    }
                    else {
                        urlFixed = url;
                    }
                    urlFixed = urlFixed.replace("http:", "https:");
                    urlFixed = urlFixed.replace("https:https:", "https:");

                    if (true) {
                        animeInfo.servers.push(
                            {
                                "server": serverName,
                                "url": urlFixed
                            }
                        )
                    }
                }


            }
        })
        if (animeInfo.servers && animeInfo.servers.length > 0) {
            animeInfo.defaultPlayer = animeInfo.servers[0].url;
        }
        res.send(animeInfo)
    }, (err) => {
        res.send(err)
    })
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
        let listItems = $(constants.DIV_LIST_HOME);
        var animeList = [];
        var buttonsNavigationHTMl = $("ul.pagination li");
        var listNavigation = [];
        console.log("size ", listItems.length)

        listItems.each((_idx, el) => {
            var anime = { title: "", imageUrl: "", url: "", website: constants.WEBSITE_NAME };
            anime.url = $(el).find("a").attr("href")?.trim();
            anime.title = $(el).find("div.seriedetails h3")?.text().trim().replace(/\n/g, '');
            anime.imageUrl = $(el).find("div.serieimg img.shadow-sm").attr("src");
            if (anime.imageUrl == "https://latanime.org/img/anime.png") {
                anime.imageUrl = $(el).find("img").attr("data-src");
            }

            if (anime.title != "") {
                animeList.push(anime);
            }
        });
        buttonsNavigationHTMl.each((_idx, el) => {
            var button = { display: null, url: null };
            let display = $(el).text().trim().replace(/\n/g, '').trim();
            let url = $(el).find("a").attr("href") || null;

            if (display != "›" && display != "‹" && display != "...") {
                button.display = display;
                button.url = url;
                listNavigation.push(button);
            }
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
        let listItems = $(constants.DIV_LIST_HOME);
        var animeList = [];
        var buttonsNavigationHTMl = $("ul.pagination li");
        var listNavigation = [];
        listItems.each((_idx, el) => {
            var anime = { title: "", imageUrl: "", url: "", website: constants.WEBSITE_NAME };
            anime.url = $(el).find("a").attr("href")?.trim();
            anime.title = $(el).find("div.seriedetails h2")?.text().trim().replace(/\n/g, '');
            anime.imageUrl = $(el).find("div.serieimg img.shadow-sm").attr("src");
            if (anime.title != "") {
                animeList.push(anime);
            }
        });
        buttonsNavigationHTMl.each((_idx, el) => {
            var button = { display: null, url: null };
            let display = $(el).text().trim().replace(/\n/g, '');
            if (display != "›" && display != "‹" && display != "...") {
                button.display = display;
                button.url = $(el).find("a").attr("href") || null;
                listNavigation.push(button);
            }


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
