const cheerio = require("cheerio");
const cloudscraper = require('cloudscraper');
const constants = require("./selectors")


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
            let chapterNumber = $(el).find("span.badge-primary").text().trim() || "";

            anime.url = $(el).find("div.card a").attr("href")?.trim();
            anime.title = $(el).find("div.card-body h5").text()?.trim().replace(/\n/g, '');
            anime.title = anime.title + " " + chapterNumber;
            anime.imageUrl = $(el).find("img.card-img-top").attr("src");

            if (shouldAddAnimeToLits(animeList, anime.title) && anime.url) {
                animeList.push(anime);
            }
        });
        res.send({ data: animeList });


    }
    catch (error) {
        res.send(error);
    }

}


exports.getAnimeInfo = (req, res) => {
    cloudscraper.get(req.body.animeUrl).then((body) => {
        var $ = cheerio.load(body);
        const animeInfo = { title: "", description: "", imageUrl: "", genreList: [], related: [], chapterList: [], state: "", website: constants.WEBSITE_NAME }
        animeInfo.title = $("div.anime_info h3").eq(0).text().trim();
        animeInfo.description = $("div.anime_info p").eq(0).text().trim();
        animeInfo.imageUrl = $("div.anime_pic img").attr("src");
        var relatedAnimeList = $("div.temporadas_tab div.col.col-lg-6 a");
        console.log(relatedAnimeList.length)

        if (relatedAnimeList && relatedAnimeList.length > 0) {
            relatedAnimeList.each((idx, el) => {
                let type = $(el).text();
                animeInfo.related.push(
                    {
                        url: $(el).attr("href"),
                        name: type
                    });
            });
        }

        var chapterCount = 0;

        // anime still in progress
        var lastChapterUrl = $("div#proxep a").attr("href");
        if (lastChapterUrl) {
            chapterCount = Number(lastChapterUrl.split(req.body.animeUrl)[1].slice(0, -1))
        }
        else {
            // anime finished

            var chapterNumbersHtml = $("div.card-bod li");
            if (chapterNumbersHtml.length > 0) {
                chapterNumbersHtml.each((_idx, el) => {
                    let text = $(el).text()
                    if (text.includes("Episodios")) {
                        chapterCount = Number(text.split("Episodios: ")[1]);
                    }
                });
            }
        }

        if (chapterCount > 0) {
            for (let index = chapterCount; index > 0; index--) {
                animeInfo.chapterList.push({
                    chapter: "Capítulo " + index,
                    date: null,
                    chapterUrl: req.body.animeUrl + index,
                })
            }
        }


        var genreListHtml = $("div.card-bod a");
        let localList = [];

        genreListHtml.each((_idx, el) => {
            let url = $(el).attr("href");

            if (url.includes("/genero/")) {
                let genreObject = { genre: $(el).text().trim() };
                if (!localList.includes(url)) {
                    animeInfo.genreList.push(genreObject);
                    localList.push(url)
                }
            }
        });

        res.send(animeInfo)
    }, (err) => {
        res.send(err)
    })
}

exports.SeeChapter = (req, res) => {
    cloudscraper.get(req.body.animeUrl).then((body) => {
        var $ = cheerio.load(body);
        const animeInfo = {
            title: "",
            date: "",
            description: "",
            defaultPlayer: "",
            servers: [],
            animeUrl: "",
            website: constants.WEBSITE_NAME
        };

        var animeInfoData = $("section.contenido");
        animeInfo.title = $(animeInfoData).find("div.breadcrumb__links h1").text().trim()
            || $("h1").first().text().trim();

        // Extraer animeUrl para el botón "Info anime" y capítulos anterior/siguiente
        animeInfo.animeUrl = $(".anime_slug a").first().attr("href")
            || $(".video_i a").first().attr("href")
            || "";

        // 1. Extraer servidores nativos del array video[i] (Desu, Magi, Okru, etc.)
        $("div.bg-servers a.servers").each((idx, el) => {
            const id = $(el).attr("data-id");
            const serverName = $(el).text().trim().replace(/\n/g, "");
            if (!id || !serverName) return;

            const regex = new RegExp(`video\\[${id}\\]\\s*=\\s*'<iframe[^>]+src="([^"]+)"`, "i");
            const match = body.match(regex);

            if (match && match[1]) {
                let urlFixed = match[1].trim();
                if (urlFixed.startsWith("/")) {
                    urlFixed = constants.WEBSITE_URL.replace(/\/$/, "") + urlFixed;
                } else if (urlFixed.startsWith("//")) {
                    urlFixed = "https:" + urlFixed;
                }

                urlFixed = urlFixed.replace("http:", "https:").replace("https:https:", "https:");

                if (!urlFixed.includes("{id}")) {
                    animeInfo.servers.push({
                        server: serverName,
                        url: urlFixed
                    });
                }
            }
        });

        // 2. Extraer servidores externos desde "var servers = [...]" (Base64 decodificado)
        try {
            const serversMatch = body.match(/var\s+servers\s*=\s*(\[[\s\S]*?\]);/);
            if (serversMatch && serversMatch[1]) {
                const parsedServers = JSON.parse(serversMatch[1]);

                for (const item of parsedServers) {
                    if (!item.remote || !item.server) continue;
                    if (["Mediafire", "1Fichier"].includes(item.server)) continue;

                    let decodedUrl = Buffer.from(item.remote, "base64").toString("utf-8").trim();
                    if (decodedUrl.startsWith("//")) {
                        decodedUrl = "https:" + decodedUrl;
                    }
                    decodedUrl = decodedUrl.replace("http:", "https:").replace("https:https:", "https:");

                    if (decodedUrl.startsWith("https://")) {
                        animeInfo.servers.push({
                            server: item.server,
                            url: decodedUrl
                        });
                    }
                }
            }
        } catch (error) {
            console.error("Error parseando var servers en JKAnime:", error);
        }

        if (animeInfo.servers && animeInfo.servers.length > 0) {
            animeInfo.defaultPlayer = animeInfo.servers[0].url;
        }

        res.send(animeInfo);
    }, (err) => {
        res.send(err);
    });
};


exports.search = (req, res) => {
    cloudscraper.get(req.body.term).then((body) => {
        var $ = cheerio.load(body);
        let listItems = $("div.anime__page__content div.mb-4.d-flex")  //$(constants.DIV_LIST_HOME);
        var animeList = [];

        let str = body.split('var animes =')[1].split("var mode =")[0]
        console.log(JSON.parse(str.trim()))


        var buttonsNavigationHTMl = $("ul.pagination li");
        var listNavigation = [];
        listItems.each((_idx, el) => {
            var anime = { title: "", imageUrl: "", url: "", website: constants.WEBSITE_NAME };
            anime.url = $(el).find("a").attr("href")?.trim();
            anime.title = $(el).find("div.seriedetails h3")?.text().trim().replace(/\n/g, '');
            anime.imageUrl = $(el).find("div.series img").attr("src");
            if (anime.imageUrl == "https://latanime.org/public/img/anime.png") {
                anime.imageUrl = $(el).find("img").attr("data-src");
            }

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

        res.send({ hrml: str, data: animeList, buttons: listNavigation });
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
        let listItems = $(constants.DIV_LIST_HOME);
        var animeList = [];
        var buttonsNavigationHTMl = $("ul.pagination li");
        var listNavigation = [];
        listItems.each((_idx, el) => {
            var anime = { title: "", imageUrl: "", url: "", website: constants.WEBSITE_NAME };
            anime.url = $(el).find("a").attr("href")?.trim();
            anime.title = $(el).find("div.seriedetails h3")?.text().trim().replace(/\n/g, '');
            anime.imageUrl = $(el).find("img").attr("data-src");
            if (anime.title != "") {
                animeList.push(anime);
            }
        });
        buttonsNavigationHTMl.each((_idx, el) => {
            var button = { display: null, url: null };
            let display = $(el).text().trim().replace(/\n/g, '');
            if (display != "›" && display != "‹") {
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

function shouldAddAnimeToLits(list, title) {
    for (let index = 0; index < list.length; index++) {
        const element = list[index];
        if (element.title == title) {
            return false;
        }
    }
    return true;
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
