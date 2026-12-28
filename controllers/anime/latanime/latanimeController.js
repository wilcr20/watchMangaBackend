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
        const originalUrl = req.body.term || "";
        const { gotScraping } = await import('got-scraping');

        const fetchHtml = async (url) => {
            try {
                return await cloudscraper.get({ uri: url, timeout: 10000 });
            } catch {
                const resp = await gotScraping({
                    url,
                    method: 'GET',
                    timeout: { request: 10000 }
                });
                return resp.body;
            }
        };

        const isCloudflareBlocked = (html) =>
            !html || html.includes("Just a moment...") || html.includes("cf-browser-verification");

        const parseCards = (html, filterQuery = "") => {
            const $ = cheerio.load(html);
            const items = [];
            const buttons = [];

            // Selecciona directamente las tarjetas que contienen .seriedetails (ignora los div de filtros)
            $("div.seriedetails").each((_idx, el) => {
                const card = $(el).closest("a").length ? $(el).closest("a") : $(el).parent();
                const linkEl = card.is("a") ? card : card.find("a").first();

                const url = linkEl.attr("href")?.trim() || "";
                const title = ($(el).find("h3").text() || $(el).find("h2").text()).trim().replace(/\n/g, '');
                let imageUrl = card.find("div.serieimg img.shadow-sm").attr("src") || card.find("img").attr("src") || "";

                if (!imageUrl || imageUrl.endsWith("/img/anime.png")) {
                    imageUrl = card.find("img").attr("data-src") || imageUrl;
                }

                if (title && url) {
                    if (!filterQuery || title.toLowerCase().includes(filterQuery)) {
                        items.push({ title, imageUrl, url, website: constants.WEBSITE_NAME });
                    }
                }
            });

            $("ul.pagination li").each((_idx, el) => {
                const display = $(el).text().trim().replace(/\n/g, '').trim();
                const url = $(el).find("a").attr("href") || null;
                if (display && display !== "›" && display !== "‹" && display !== "...") {
                    buttons.push({ display, url });
                }
            });

            return { items, buttons };
        };

        // 1. Intento directo a la URL original (/buscar?q=...)
        let body = await fetchHtml(originalUrl);

        // 2. Si es Latanime y Cloudflare bloqueó /buscar, fallback a /animes (pág 1 a 5 en paralelo)
        if (isCloudflareBlocked(body) && originalUrl.includes("latanime.org") && originalUrl.includes("/buscar")) {
            const parsedUrl = new URL(originalUrl);
            const query = (parsedUrl.searchParams.get("q") || "").trim().toLowerCase();
            const pages = [1, 2, 3, 4, 5].map(p =>
                fetchHtml(`https://latanime.org{p}`).catch(() => "")
            );
            const htmlPages = await Promise.all(pages);
            const validPages = htmlPages.filter(h => !isCloudflareBlocked(h));

            if (validPages.length === 0) {
                return res.send({ statusCode: 403, error: "Cloudflare challenge", data: [] });
            }

            const merged = [];
            const seenUrls = new Set();
            for (const pageHtml of validPages) {
                const { items } = parseCards(pageHtml, query);
                for (const item of items) {
                    if (!seenUrls.has(item.url)) {
                        seenUrls.add(item.url);
                        merged.push(item);
                    }
                }
            }
            return res.send({ data: merged, buttons: [] });
        }

        if (isCloudflareBlocked(body)) {
            return res.send({ statusCode: 403, error: "Cloudflare challenge", data: [] });
        }

        const { items, buttons } = parseCards(body);
        res.send({ data: items, buttons });
    } catch (error) {
        res.send(error);
    }
};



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
    }, (err) => {
        res.send(err)
    });
}