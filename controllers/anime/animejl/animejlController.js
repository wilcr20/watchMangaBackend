const cheerio = require("cheerio");
const cloudscraper = require('cloudscraper');
const constants = require("./selectors")


exports.home = (_, res) => {
    cloudscraper.get(constants.WEBSITE_URL).then((body) => {
        var $ = cheerio.load(body);
        let listItems = $(constants.UL_LIST_EPISODES_HOME);
        console.log(listItems.length)
        var animeList = [];
        listItems.each((_idx, el) => {

            var anime = { title: "", imageUrl: "", url: "", chapterNumber: null, website: constants.WEBSITE_NAME };
            anime.url = $(el).find("a").attr("href");
            let chapterNumber = $(el).find("span.Capi").text();
            anime.title = $(el).find("strong").text().replace(/\n/g, '');
            anime.chapterNumber = chapterNumber.replace("Episodio ", "");

            anime.imageUrl = constants.WEBSITE_URL + "/" + $(el).find("span img").attr("src");
            animeList.push(anime);

        });
        res.send({ data: animeList });
    }, (err) => {
        res.send(err)
    })
}

exports.search = (req, res) => {
    var options = {
        uri: req.body.term, // "https://www3.animeflv.net/browse?q=" +
        timeout: 10000
    }
    cloudscraper.get(options).then((body) => {
        var $ = cheerio.load(body);
        let listItems = $(constants.UL_LIST_ANIMES);
        var animeList = [];
        var listNavigation = [];

        var buttonsNavigationHTMl = $(constants.DIV_PAGINATION);
        console.log(buttonsNavigationHTMl.length)
        listItems.each((_idx, el) => {
            var anime = { title: "", imageUrl: "", url: "", website: constants.WEBSITE_NAME };
            anime.url = $(el).find("a").attr("href").trim() || null;
            anime.title = $(el).find("h3").text().trim().replace(/\n/g, '') || null;
            anime.imageUrl = constants.WEBSITE_URL + $(el).find(constants.FIGURE_IMG).attr("src");
            animeList.push(anime);
        });

        buttonsNavigationHTMl.each((_idx, el) => {
            var button = { display: null, url: null };
            let display = $(el).text().trim().replace(/\n/g, '');
            if (display !== "«" && display !== "»" && display != "...") {
                button.display = display;
                button.url = $(el).find("a").attr("href") || null;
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
    cloudscraper.get(options).then((body) => {
        var $ = cheerio.load(body);
        let listItems = $(constants.UL_LIST_ANIMES);
        var animeList = [];
        var listNavigation = [];

        var buttonsNavigationHTMl = $(constants.DIV_PAGINATION);
        listItems.each((_idx, el) => {
            var anime = { title: "", imageUrl: "", url: "", website: constants.WEBSITE_NAME };
            anime.url = $(el).find("a").attr("href").trim();
            anime.title = $(el).find("h3").text().trim().replace(/\n/g, '');
            anime.imageUrl = constants.WEBSITE_URL + $(el).find(constants.FIGURE_IMG).attr("src");
            animeList.push(anime);
        });
        buttonsNavigationHTMl.each((_idx, el) => {
            var button = { display: null, url: null };
            let display = $(el).text().trim().replace(/\n/g, '');
            if (display !== "«" && display !== "»" && display != "...") {
                button.display = display;
                button.url = $(el).find("a").attr("href") || null;
                listNavigation.push(button);
            }

        });

        res.send({ data: animeList, buttons: listNavigation });
    }, (err) => {
        res.send(err)
    });
}

exports.getAnimeInfo = (req, res) => {
    var options = {
        uri: req.body.animeUrl,
        timeout: 10000
    }
    cloudscraper.get(options).then((body) => {
        var $ = cheerio.load(body);
        const animeInfo = { title: "", description: "", imageUrl: "", genreList: [], related: [], chapterList: [], state: "", website: constants.WEBSITE_NAME }
        animeInfo.title = $("h1.Title").text();
        // animeInfo.description = $("div.Description p").eq(1).text().trim();
        animeInfo.imageUrl = $("div.AnimeCover").find("img").attr("src");
        animeInfo.state = $('p.AnmStts').text().trim();

        // Extraer la sinopsis real (evitando la ficha SEO de "📘 Título del Anime...")
        let synopsisText = "";
        const sinopsisHeading = $("h2, h3, h4, strong, p")
            .filter((_, el) => /Sinopsis de\s+/i.test($(el).text()))
            .first();

        if (sinopsisHeading.length > 0) {
            const container = sinopsisHeading.closest("div, section");
            const paragraphs = container.find("p").toArray()
                .map((p) => $(p).text().trim())
                .filter((txt) =>
                    txt.length > 40 &&
                    !/Sinopsis de\s+/i.test(txt) &&
                    !txt.startsWith("➤") &&
                    !txt.includes("📘 Título del Anime:")
                );

            if (paragraphs.length > 0) {
                synopsisText = paragraphs.join("\n\n");
            }
        }

        // Fallback para fichas antiguas de Anime-JL sin el bloque "Sinopsis de..."
        if (!synopsisText) {
            const descParagraphs = $("div.Description p").toArray()
                .map((p) => $(p).text().trim())
                .filter((txt) =>
                    txt.length > 30 &&
                    !txt.startsWith("Descargar ") &&
                    !txt.includes("📘 Título del Anime:")
                );
            synopsisText = descParagraphs[0] || $("div.Description p").eq(1).text().trim();
        }

        animeInfo.description = synopsisText;



        var relatedAnimeList = $("ul.ListAnmRel li");
        if (relatedAnimeList && relatedAnimeList.length > 0) {
            relatedAnimeList.each((idx, el) => {
                let title = $(el).text().trim();
                animeInfo.related.push(
                    {
                        url: $(el).find("a").attr("href"),
                        name: title
                    });
            });
        }

        try {
            let listChapters = JSON.parse(body.split("var episodes =")[1]?.split("var in_library")[0]?.trim()?.replace(",];", "]"))

            for (let index = 0; index < listChapters.length; index++) {
                const chapter = listChapters[index];

                let chapterNumber = chapter[0];
                animeInfo.chapterList.push({
                    chapter: "Capítulo " + chapterNumber,
                    date: null,
                    chapterNumber: chapter[0],
                    chapterUrl: req.body.animeUrl + "/" + chapter[1]
                });

            }
        } catch (error) {

        }



        var genreListHtml = $("nav.Nvgnrs a");
        console.log(genreListHtml.length)
        genreListHtml.each((_idx, el) => {
            animeInfo.genreList.push(
                {
                    genre: $(el).text().trim()
                });
        });
        res.send(animeInfo)
    }, (err) => {
        res.send(animeInfo)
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

        animeInfo.title = $("h1.Title").text().trim();
        animeInfo.animeUrl = req.body.animeUrl.split("/episodio")[0];

        const serversNameList = $("ul.CapiTnv li");
        var serversUrlList = body.split('iframe src="');

        serversNameList.each((index, el) => {
            const server = serversUrlList[index + 1];
            const serverUrl = server.split('"')[0]  //.includes("http")
            animeInfo.servers.push(
                {
                    server: $(el).attr("title"),
                    url: serverUrl
                });
        });

        res.send(animeInfo)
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
