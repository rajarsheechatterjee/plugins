"use strict";
var __assign = (this && this.__assign) || function () {
    __assign = Object.assign || function(t) {
        for (var s, i = 1, n = arguments.length; i < n; i++) {
            s = arguments[i];
            for (var p in s) if (Object.prototype.hasOwnProperty.call(s, p))
                t[p] = s[p];
        }
        return t;
    };
    return __assign.apply(this, arguments);
};
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __generator = (this && this.__generator) || function (thisArg, body) {
    var _ = { label: 0, sent: function() { if (t[0] & 1) throw t[1]; return t[1]; }, trys: [], ops: [] }, f, y, t, g = Object.create((typeof Iterator === "function" ? Iterator : Object).prototype);
    return g.next = verb(0), g["throw"] = verb(1), g["return"] = verb(2), typeof Symbol === "function" && (g[Symbol.iterator] = function() { return this; }), g;
    function verb(n) { return function (v) { return step([n, v]); }; }
    function step(op) {
        if (f) throw new TypeError("Generator is already executing.");
        while (g && (g = 0, op[0] && (_ = 0)), _) try {
            if (f = 1, y && (t = op[0] & 2 ? y["return"] : op[0] ? y["throw"] || ((t = y["return"]) && t.call(y), 0) : y.next) && !(t = t.call(y, op[1])).done) return t;
            if (y = 0, t) op = [op[0] & 2, t.value];
            switch (op[0]) {
                case 0: case 1: t = op; break;
                case 4: _.label++; return { value: op[1], done: false };
                case 5: _.label++; y = op[1]; op = [0]; continue;
                case 7: op = _.ops.pop(); _.trys.pop(); continue;
                default:
                    if (!(t = _.trys, t = t.length > 0 && t[t.length - 1]) && (op[0] === 6 || op[0] === 2)) { _ = 0; continue; }
                    if (op[0] === 3 && (!t || (op[1] > t[0] && op[1] < t[3]))) { _.label = op[1]; break; }
                    if (op[0] === 6 && _.label < t[1]) { _.label = t[1]; t = op; break; }
                    if (t && _.label < t[2]) { _.label = t[2]; _.ops.push(op); break; }
                    if (t[2]) _.ops.pop();
                    _.trys.pop(); continue;
            }
            op = body.call(thisArg, _);
        } catch (e) { op = [6, e]; y = 0; } finally { f = t = 0; }
        if (op[0] & 5) throw op[1]; return { value: op[0] ? op[1] : void 0, done: true };
    }
};
Object.defineProperty(exports, "__esModule", { value: true });
var cheerio_1 = require("cheerio");
var fetch_1 = require("@libs/fetch");
var novelStatus_1 = require("@libs/novelStatus");
/** Ignores case, punctuation and accents, so "alices" finds "Alice’s". */
var normalize = function (text) {
    return text
        .toLowerCase()
        .replace(/['’‘]/g, '')
        .replace(/[^a-z0-9]+/g, ' ')
        .trim();
};
var PublicDomainDemo = /** @class */ (function () {
    function PublicDomainDemo() {
        var _this = this;
        this.id = 'publicdomaindemo';
        this.name = 'Public Domain Demo';
        this.icon = 'icon.png';
        // scripts/build.mjs fills in both addresses. The app opens `site` in a web
        // page; `filesUrl` is where the same files can be fetched directly.
        this.site = 'https://github.com/rajarsheechatterjee/plugins';
        this.version = '1.0.0';
        this.filesUrl = 'https://raw.githubusercontent.com/rajarsheechatterjee/plugins/dist/';
        this.resolveUrl = function (path, isNovel) {
            return "".concat(_this.site, "/").concat(isNovel ? 'tree' : 'blob', "/dist/").concat(path);
        };
    }
    PublicDomainDemo.prototype.get = function (path) {
        return __awaiter(this, void 0, void 0, function () {
            var url, response;
            return __generator(this, function (_a) {
                switch (_a.label) {
                    case 0:
                        url = this.filesUrl + path;
                        return [4 /*yield*/, (0, fetch_1.fetchApi)(url)];
                    case 1:
                        response = _a.sent();
                        if (!response.ok) {
                            throw new Error("Could not load ".concat(url, " (HTTP ").concat(response.status, ")"));
                        }
                        return [2 /*return*/, response];
                }
            });
        });
    };
    PublicDomainDemo.prototype.getBooks = function () {
        return __awaiter(this, void 0, Promise, function () {
            var response;
            return __generator(this, function (_a) {
                switch (_a.label) {
                    case 0: return [4 /*yield*/, this.get('books/index.json')];
                    case 1:
                        response = _a.sent();
                        return [2 /*return*/, response.json()];
                }
            });
        });
    };
    PublicDomainDemo.prototype.toNovelItem = function (book) {
        return {
            name: book.name,
            path: book.path,
            cover: this.filesUrl + book.cover,
        };
    };
    PublicDomainDemo.prototype.popularNovels = function (pageNo) {
        return __awaiter(this, void 0, Promise, function () {
            var books;
            var _this = this;
            return __generator(this, function (_a) {
                switch (_a.label) {
                    case 0:
                        // The catalogue is a single page; an empty page tells the app to stop.
                        if (pageNo > 1)
                            return [2 /*return*/, []];
                        return [4 /*yield*/, this.getBooks()];
                    case 1:
                        books = _a.sent();
                        return [2 /*return*/, books.map(function (book) { return _this.toNovelItem(book); })];
                }
            });
        });
    };
    PublicDomainDemo.prototype.searchNovels = function (searchTerm, pageNo) {
        return __awaiter(this, void 0, Promise, function () {
            var query, books;
            var _this = this;
            return __generator(this, function (_a) {
                switch (_a.label) {
                    case 0:
                        query = normalize(searchTerm);
                        if (pageNo > 1 || !query)
                            return [2 /*return*/, []];
                        return [4 /*yield*/, this.getBooks()];
                    case 1:
                        books = _a.sent();
                        return [2 /*return*/, books
                                .filter(function (book) { return normalize("".concat(book.name, " ").concat(book.author)).indexOf(query) !== -1; })
                                .map(function (book) { return _this.toNovelItem(book); })];
                }
            });
        });
    };
    PublicDomainDemo.prototype.parseNovel = function (novelPath) {
        return __awaiter(this, void 0, Promise, function () {
            var books, book;
            return __generator(this, function (_a) {
                switch (_a.label) {
                    case 0: return [4 /*yield*/, this.getBooks()];
                    case 1:
                        books = _a.sent();
                        book = books.filter(function (item) { return item.path === novelPath; })[0];
                        if (!book)
                            throw new Error("Book not found: ".concat(novelPath));
                        return [2 /*return*/, __assign(__assign({}, this.toNovelItem(book)), { author: book.author, genres: book.genres, summary: book.summary, status: novelStatus_1.NovelStatus.Completed, chapters: book.chapters })];
                }
            });
        });
    };
    PublicDomainDemo.prototype.parseChapter = function (chapterPath) {
        return __awaiter(this, void 0, Promise, function () {
            var response, $, _a, chapter;
            return __generator(this, function (_b) {
                switch (_b.label) {
                    case 0: return [4 /*yield*/, this.get(chapterPath)];
                    case 1:
                        response = _b.sent();
                        _a = cheerio_1.load;
                        return [4 /*yield*/, response.text()];
                    case 2:
                        $ = _a.apply(void 0, [_b.sent()]);
                        chapter = $('#chapter').html();
                        if (!chapter)
                            throw new Error("No chapter text found: ".concat(chapterPath));
                        return [2 /*return*/, chapter];
                }
            });
        });
    };
    return PublicDomainDemo;
}());
exports.default = new PublicDomainDemo();
