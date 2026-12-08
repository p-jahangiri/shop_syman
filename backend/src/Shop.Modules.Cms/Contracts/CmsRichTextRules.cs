using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
using Shop.SharedKernel;

namespace Shop.Modules.Cms;

public static partial class CmsRichTextRules
{
    private const int MaxDepth = 12;
    private const int MaxNodes = 1500;

    private static readonly HashSet<string> AllowedFonts = new(StringComparer.Ordinal)
    {
        "Vazirmatn",
        "Noto Sans Arabic",
        "Rubik",
        "Lalezar",
        "Amiri",
        "Inter",
        "JetBrains Mono",
    };

    private static readonly HashSet<string> AllowedFontSizes = new(StringComparer.Ordinal)
    {
        "12px", "14px", "16px", "18px", "20px", "24px", "28px", "36px", "48px",
    };

    private static readonly HashSet<string> AllowedCalloutTones = new(StringComparer.Ordinal)
    {
        "info", "tip", "success", "warning", "promo",
    };

    private static readonly HashSet<string> AllowedStickerIds = new(StringComparer.Ordinal)
    {
        "promo-sale", "promo-hot", "promo-new", "promo-gift", "promo-limited", "promo-best",
        "trust-original", "trust-express", "trust-secure", "trust-support", "trust-award", "trust-price",
        "tech-flagship", "tech-fast", "tech-battery", "tech-premium", "tech-launch", "tech-tip",
        "react-verified", "react-love", "react-like", "react-star", "react-party", "react-notice",
    };

    private static readonly HashSet<string> AllowedTextAligns = new(StringComparer.Ordinal) { "left", "center", "right", "justify" };
    private static readonly HashSet<string> AllowedDirs = new(StringComparer.Ordinal) { "rtl", "ltr", "auto" };
    private static readonly HashSet<string> AllowedAligns = new(StringComparer.Ordinal) { "start", "center", "end" };
    private static readonly HashSet<string> AllowedSizes = new(StringComparer.Ordinal) { "sm", "md", "lg" };
    private static readonly HashSet<string> AllowedLineHeights = new(StringComparer.Ordinal) { "1.3", "1.5", "1.75", "2", "2.4" };

    [GeneratedRegex(@"\A(?:auto|(?:1[5-9]|[2-9]\d|100)%|(?:[6-9]\d|[1-9]\d{2}|1[01]\d{2}|1200)px)\z", RegexOptions.CultureInvariant)]
    private static partial Regex ImageWidthPattern();

    [GeneratedRegex(@"\A#[0-9a-fA-F]{6}\z", RegexOptions.CultureInvariant)]
    private static partial Regex HexColorPattern();

    [GeneratedRegex(@"\A[a-zA-Z0-9_-]{0,32}\z", RegexOptions.CultureInvariant)]
    private static partial Regex CodeLanguagePattern();

    [GeneratedRegex(@"\A#[a-zA-Z0-9_-]{1,119}\z", RegexOptions.CultureInvariant)]
    private static partial Regex AnchorHrefPattern();

    [GeneratedRegex(@"\Amailto:[^\s@]+@[^\s@]+\.[^\s@]+\z", RegexOptions.CultureInvariant)]
    private static partial Regex MailtoPattern();

    [GeneratedRegex(@"\Atel:[+0-9()-]{4,24}\z", RegexOptions.CultureInvariant)]
    private static partial Regex TelPattern();

    public static void Validate(JsonObject? doc)
    {
        if (doc is null) throw CmsPageRules.Invalid();
        EnsureAllowedKeys(doc, "type", "content");
        if (ReadString(doc, "type") != "doc") throw CmsPageRules.Invalid();
        var content = ReadArray(doc, "content");
        if (content is null || content.Count is < 1 or > 200) throw CmsPageRules.Invalid();

        var count = 1;
        var hasContent = false;
        foreach (var child in content)
        {
            if (child is not JsonObject obj) throw CmsPageRules.Invalid();
            ValidateBlock(obj, 1, ref count, ref hasContent);
        }
        if (!hasContent) throw CmsPageRules.Invalid();
    }

    public static IEnumerable<string> ExtractImageUrls(JsonObject? doc)
    {
        if (doc is null) yield break;
        var stack = new Stack<JsonObject>();
        stack.Push(doc);
        while (stack.Count > 0)
        {
            var node = stack.Pop();
            var type = node["type"] is JsonValue tv && tv.TryGetValue<string>(out var t) ? t : null;
            if (type is "image" or "sticker" or "inlineSticker"
                && node["attrs"] is JsonObject attrs
                && attrs["src"] is JsonValue sv
                && sv.TryGetValue<string>(out var src)
                && !string.IsNullOrEmpty(src))
            {
                yield return src;
            }
            if (node["content"] is JsonArray children)
            {
                foreach (var child in children)
                    if (child is JsonObject childObj) stack.Push(childObj);
            }
        }
    }

    public static bool SafeHref(string? value)
    {
        if (string.IsNullOrEmpty(value) || value.Length > 1500) return false;
        if (value.Any(c => char.IsWhiteSpace(c) || char.IsControl(c) || c == '\\')) return false;
        if (value.StartsWith('/'))
            return !value.StartsWith("//", StringComparison.Ordinal) && !value.Contains("%00", StringComparison.OrdinalIgnoreCase);
        if (value.StartsWith('#')) return AnchorHrefPattern().IsMatch(value);
        if (value.StartsWith("mailto:", StringComparison.Ordinal)) return MailtoPattern().IsMatch(value);
        if (value.StartsWith("tel:", StringComparison.Ordinal)) return TelPattern().IsMatch(value);
        return Uri.TryCreate(value, UriKind.Absolute, out var uri)
            && uri.Scheme == Uri.UriSchemeHttps
            && uri.Host.Length > 0
            && uri.UserInfo.Length == 0;
    }

    private static void ValidateBlock(JsonObject node, int depth, ref int count, ref bool hasContent)
    {
        if (depth > MaxDepth || ++count > MaxNodes) throw CmsPageRules.Invalid();
        var type = ReadString(node, "type") ?? throw CmsPageRules.Invalid();
        switch (type)
        {
            case "paragraph":
                EnsureAllowedKeys(node, "type", "attrs", "content");
                ValidateAlignDirAttrs(ReadOptionalObject(node, "attrs"));
                ValidateInlineChildren(ReadOptionalArray(node, "content"), 400, depth + 1, ref count, ref hasContent);
                break;

            case "heading":
                EnsureAllowedKeys(node, "type", "attrs", "content");
                var hAttrs = ReadRequiredObject(node, "attrs");
                EnsureAllowedKeys(hAttrs, "level", "textAlign", "dir", "lineHeight");
                var level = ReadRequiredInt(hAttrs, "level");
                if (level is < 1 or > 4) throw CmsPageRules.Invalid();
                ValidateOptionalEnum(hAttrs, "textAlign", AllowedTextAligns);
                ValidateOptionalEnum(hAttrs, "dir", AllowedDirs);
                ValidateOptionalEnum(hAttrs, "lineHeight", AllowedLineHeights);
                ValidateInlineChildren(ReadOptionalArray(node, "content"), 200, depth + 1, ref count, ref hasContent);
                break;

            case "codeBlock":
                EnsureAllowedKeys(node, "type", "attrs", "content");
                var cbAttrs = ReadOptionalObject(node, "attrs");
                if (cbAttrs is not null)
                {
                    EnsureAllowedKeys(cbAttrs, "language");
                    var lang = ReadOptionalString(cbAttrs, "language");
                    if (lang is not null && !CodeLanguagePattern().IsMatch(lang)) throw CmsPageRules.Invalid();
                }
                var cbContent = ReadOptionalArray(node, "content");
                if (cbContent is not null)
                {
                    if (cbContent.Count > 50) throw CmsPageRules.Invalid();
                    foreach (var item in cbContent)
                    {
                        if (item is not JsonObject tObj) throw CmsPageRules.Invalid();
                        if (depth + 1 > MaxDepth || ++count > MaxNodes) throw CmsPageRules.Invalid();
                        EnsureAllowedKeys(tObj, "type", "text");
                        if (ReadString(tObj, "type") != "text") throw CmsPageRules.Invalid();
                        var txt = ReadString(tObj, "text") ?? throw CmsPageRules.Invalid();
                        ValidateSafeText(txt, 16000);
                        if (!string.IsNullOrWhiteSpace(txt)) hasContent = true;
                    }
                }
                break;

            case "horizontalRule":
                EnsureAllowedKeys(node, "type");
                hasContent = true;
                break;

            case "image":
                EnsureAllowedKeys(node, "type", "attrs");
                ValidateImageAttrs(ReadRequiredObject(node, "attrs"));
                hasContent = true;
                break;

            case "sticker":
                EnsureAllowedKeys(node, "type", "attrs");
                ValidateStickerAttrs(ReadRequiredObject(node, "attrs"));
                hasContent = true;
                break;

            case "blockquote":
                EnsureAllowedKeys(node, "type", "attrs", "content");
                ValidateDirOnlyAttrs(ReadOptionalObject(node, "attrs"));
                ValidateBlockChildren(ReadArray(node, "content"), 1, 60, depth + 1, ref count, ref hasContent);
                break;

            case "callout":
                EnsureAllowedKeys(node, "type", "attrs", "content");
                var cAttrs = ReadRequiredObject(node, "attrs");
                EnsureAllowedKeys(cAttrs, "tone", "title", "dir");
                var tone = ReadString(cAttrs, "tone");
                if (tone is null || !AllowedCalloutTones.Contains(tone)) throw CmsPageRules.Invalid();
                var title = ReadOptionalString(cAttrs, "title");
                if (title is not null) ValidateSafeText(title, 160);
                ValidateOptionalEnum(cAttrs, "dir", AllowedDirs);
                ValidateBlockChildren(ReadArray(node, "content"), 1, 40, depth + 1, ref count, ref hasContent);
                break;

            case "bulletList":
                EnsureAllowedKeys(node, "type", "attrs", "content");
                ValidateDirOnlyAttrs(ReadOptionalObject(node, "attrs"));
                ValidateListItems(ReadArray(node, "content"), depth + 1, ref count, ref hasContent);
                break;

            case "orderedList":
                EnsureAllowedKeys(node, "type", "attrs", "content");
                var olAttrs = ReadOptionalObject(node, "attrs");
                if (olAttrs is not null)
                {
                    EnsureAllowedKeys(olAttrs, "start", "dir");
                    var start = ReadOptionalInt(olAttrs, "start");
                    if (start is < 1 or > 9999) throw CmsPageRules.Invalid();
                    ValidateOptionalEnum(olAttrs, "dir", AllowedDirs);
                }
                ValidateListItems(ReadArray(node, "content"), depth + 1, ref count, ref hasContent);
                break;

            case "taskList":
                EnsureAllowedKeys(node, "type", "attrs", "content");
                ValidateDirOnlyAttrs(ReadOptionalObject(node, "attrs"));
                ValidateTaskItems(ReadArray(node, "content"), depth + 1, ref count, ref hasContent);
                break;

            case "table":
                EnsureAllowedKeys(node, "type", "content");
                ValidateTable(ReadArray(node, "content"), depth + 1, ref count, ref hasContent);
                break;

            default:
                throw CmsPageRules.Invalid();
        }
    }

    private static void ValidateBlockChildren(JsonArray? children, int min, int max, int depth, ref int count, ref bool hasContent)
    {
        if (children is null || children.Count < min || children.Count > max) throw CmsPageRules.Invalid();
        foreach (var child in children)
        {
            if (child is not JsonObject obj) throw CmsPageRules.Invalid();
            ValidateBlock(obj, depth, ref count, ref hasContent);
        }
    }

    private static void ValidateListItems(JsonArray? items, int depth, ref int count, ref bool hasContent)
    {
        if (items is null || items.Count is < 1 or > 100) throw CmsPageRules.Invalid();
        foreach (var item in items)
        {
            if (item is not JsonObject obj) throw CmsPageRules.Invalid();
            if (depth > MaxDepth || ++count > MaxNodes) throw CmsPageRules.Invalid();
            EnsureAllowedKeys(obj, "type", "content");
            if (ReadString(obj, "type") != "listItem") throw CmsPageRules.Invalid();
            ValidateBlockChildren(ReadArray(obj, "content"), 1, 40, depth + 1, ref count, ref hasContent);
        }
    }

    private static void ValidateTaskItems(JsonArray? items, int depth, ref int count, ref bool hasContent)
    {
        if (items is null || items.Count is < 1 or > 100) throw CmsPageRules.Invalid();
        foreach (var item in items)
        {
            if (item is not JsonObject obj) throw CmsPageRules.Invalid();
            if (depth > MaxDepth || ++count > MaxNodes) throw CmsPageRules.Invalid();
            EnsureAllowedKeys(obj, "type", "attrs", "content");
            if (ReadString(obj, "type") != "taskItem") throw CmsPageRules.Invalid();
            var attrs = ReadRequiredObject(obj, "attrs");
            EnsureAllowedKeys(attrs, "checked");
            if (attrs["checked"] is not JsonValue cv || !cv.TryGetValue<bool>(out _)) throw CmsPageRules.Invalid();
            ValidateBlockChildren(ReadArray(obj, "content"), 1, 30, depth + 1, ref count, ref hasContent);
        }
    }

    private static void ValidateTable(JsonArray? rows, int depth, ref int count, ref bool hasContent)
    {
        if (rows is null || rows.Count is < 1 or > 40) throw CmsPageRules.Invalid();
        foreach (var rowNode in rows)
        {
            if (rowNode is not JsonObject rowObj) throw CmsPageRules.Invalid();
            if (depth > MaxDepth || ++count > MaxNodes) throw CmsPageRules.Invalid();
            EnsureAllowedKeys(rowObj, "type", "content");
            if (ReadString(rowObj, "type") != "tableRow") throw CmsPageRules.Invalid();
            var cells = ReadArray(rowObj, "content");
            if (cells is null || cells.Count is < 1 or > 12) throw CmsPageRules.Invalid();
            foreach (var cellNode in cells)
            {
                if (cellNode is not JsonObject cellObj) throw CmsPageRules.Invalid();
                if (depth + 1 > MaxDepth || ++count > MaxNodes) throw CmsPageRules.Invalid();
                EnsureAllowedKeys(cellObj, "type", "attrs", "content");
                var cellType = ReadString(cellObj, "type");
                if (cellType is not ("tableHeader" or "tableCell")) throw CmsPageRules.Invalid();
                var attrs = ReadOptionalObject(cellObj, "attrs");
                if (attrs is not null)
                {
                    EnsureAllowedKeys(attrs, "colspan", "rowspan", "colwidth");
                    var colspan = ReadOptionalInt(attrs, "colspan");
                    if (colspan is < 1 or > 12) throw CmsPageRules.Invalid();
                    var rowspan = ReadOptionalInt(attrs, "rowspan");
                    if (rowspan is < 1 or > 40) throw CmsPageRules.Invalid();
                    if (attrs.TryGetPropertyValue("colwidth", out var cwNode) && cwNode is not null)
                    {
                        if (cwNode is not JsonArray cwArr || cwArr.Count > 12) throw CmsPageRules.Invalid();
                        foreach (var w in cwArr)
                        {
                            if (w is not JsonValue wv || !wv.TryGetValue<int>(out var wi) || wi is < 16 or > 2000)
                                throw CmsPageRules.Invalid();
                        }
                    }
                }
                ValidateBlockChildren(ReadArray(cellObj, "content"), 1, 20, depth + 2, ref count, ref hasContent);
            }
        }
    }

    private static void ValidateInlineChildren(JsonArray? children, int max, int depth, ref int count, ref bool hasContent)
    {
        if (children is null) return;
        if (children.Count > max) throw CmsPageRules.Invalid();
        foreach (var child in children)
        {
            if (child is not JsonObject obj) throw CmsPageRules.Invalid();
            if (depth > MaxDepth || ++count > MaxNodes) throw CmsPageRules.Invalid();
            var type = ReadString(obj, "type") ?? throw CmsPageRules.Invalid();
            switch (type)
            {
                case "text":
                    EnsureAllowedKeys(obj, "type", "text", "marks");
                    var txt = ReadString(obj, "text") ?? throw CmsPageRules.Invalid();
                    ValidateSafeText(txt, 16000);
                    if (!string.IsNullOrWhiteSpace(txt)) hasContent = true;
                    ValidateMarks(ReadOptionalArray(obj, "marks"));
                    break;
                case "hardBreak":
                    EnsureAllowedKeys(obj, "type");
                    break;
                case "inlineSticker":
                    EnsureAllowedKeys(obj, "type", "attrs");
                    ValidateStickerAttrs(ReadRequiredObject(obj, "attrs"));
                    hasContent = true;
                    break;
                case "emoji":
                    EnsureAllowedKeys(obj, "type", "attrs");
                    ValidateEmojiAttrs(ReadRequiredObject(obj, "attrs"));
                    hasContent = true;
                    break;
                default:
                    throw CmsPageRules.Invalid();
            }
        }
    }

    private static void ValidateMarks(JsonArray? marks)
    {
        if (marks is null) return;
        if (marks.Count > 12) throw CmsPageRules.Invalid();
        foreach (var m in marks)
        {
            if (m is not JsonObject obj) throw CmsPageRules.Invalid();
            var type = ReadString(obj, "type") ?? throw CmsPageRules.Invalid();
            switch (type)
            {
                case "bold":
                case "italic":
                case "underline":
                case "strike":
                case "code":
                case "subscript":
                case "superscript":
                    EnsureAllowedKeys(obj, "type");
                    break;
                case "textStyle":
                    EnsureAllowedKeys(obj, "type", "attrs");
                    var ts = ReadOptionalObject(obj, "attrs");
                    if (ts is not null)
                    {
                        EnsureAllowedKeys(ts, "fontFamily", "fontSize", "color");
                        ValidateOptionalEnum(ts, "fontFamily", AllowedFonts);
                        ValidateOptionalEnum(ts, "fontSize", AllowedFontSizes);
                        var color = ReadOptionalString(ts, "color");
                        if (color is not null && !HexColorPattern().IsMatch(color)) throw CmsPageRules.Invalid();
                    }
                    break;
                case "highlight":
                    EnsureAllowedKeys(obj, "type", "attrs");
                    var hl = ReadOptionalObject(obj, "attrs");
                    if (hl is not null)
                    {
                        EnsureAllowedKeys(hl, "color");
                        var color = ReadOptionalString(hl, "color");
                        if (color is not null && !HexColorPattern().IsMatch(color)) throw CmsPageRules.Invalid();
                    }
                    break;
                case "link":
                    EnsureAllowedKeys(obj, "type", "attrs");
                    var link = ReadRequiredObject(obj, "attrs");
                    EnsureAllowedKeys(link, "href", "target", "rel");
                    var href = ReadString(link, "href");
                    if (!SafeHref(href)) throw CmsPageRules.Invalid();
                    var target = ReadOptionalString(link, "target");
                    if (target is not null && target is not ("_blank" or "_self")) throw CmsPageRules.Invalid();
                    var rel = ReadOptionalString(link, "rel");
                    if (rel is not null) ValidateSafeText(rel, 80);
                    break;
                default:
                    throw CmsPageRules.Invalid();
            }
        }
    }

    private static void ValidateImageAttrs(JsonObject attrs)
    {
        EnsureAllowedKeys(attrs, "src", "alt", "caption", "width", "align", "rounded");
        var src = ReadString(attrs, "src");
        if (!PublicImageUrlRules.IsValid(src)) throw CmsPageRules.Invalid();
        var alt = ReadOptionalString(attrs, "alt");
        if (alt is not null) ValidateSafeText(alt, 240);
        var caption = ReadOptionalString(attrs, "caption");
        if (caption is not null) ValidateSafeText(caption, 300);
        var width = ReadOptionalString(attrs, "width");
        if (width is not null && !ImageWidthPattern().IsMatch(width)) throw CmsPageRules.Invalid();
        ValidateOptionalEnum(attrs, "align", AllowedAligns);
        if (attrs.TryGetPropertyValue("rounded", out var rNode) && rNode is not null)
        {
            if (rNode is not JsonValue rv || !rv.TryGetValue<bool>(out _)) throw CmsPageRules.Invalid();
        }
    }

    private static void ValidateStickerAttrs(JsonObject attrs)
    {
        EnsureAllowedKeys(attrs, "stickerId", "src", "label", "size", "widthPx", "align");
        var stickerId = ReadOptionalString(attrs, "stickerId");
        var src = ReadOptionalString(attrs, "src");
        var hasId = !string.IsNullOrEmpty(stickerId);
        var hasSrc = !string.IsNullOrEmpty(src);
        if (hasId == hasSrc) throw CmsPageRules.Invalid();
        if (hasId && !AllowedStickerIds.Contains(stickerId!)) throw CmsPageRules.Invalid();
        if (hasSrc && !PublicImageUrlRules.IsValid(src)) throw CmsPageRules.Invalid();
        var label = ReadOptionalString(attrs, "label");
        if (label is not null) ValidateSafeText(label, 120);
        ValidateOptionalEnum(attrs, "size", AllowedSizes);
        var widthPx = ReadOptionalInt(attrs, "widthPx");
        if (widthPx is < 24 or > 480) throw CmsPageRules.Invalid();
        ValidateOptionalEnum(attrs, "align", AllowedAligns);
    }

    private static void ValidateEmojiAttrs(JsonObject attrs)
    {
        EnsureAllowedKeys(attrs, "native", "sizePx", "label");
        var native = ReadString(attrs, "native");
        if (string.IsNullOrWhiteSpace(native)) throw CmsPageRules.Invalid();
        ValidateSafeText(native, 32);
        var sizePx = ReadOptionalInt(attrs, "sizePx");
        if (sizePx is < 16 or > 160) throw CmsPageRules.Invalid();
        var label = ReadOptionalString(attrs, "label");
        if (label is not null) ValidateSafeText(label, 120);
    }

    private static void ValidateAlignDirAttrs(JsonObject? attrs)
    {
        if (attrs is null) return;
        EnsureAllowedKeys(attrs, "textAlign", "dir", "lineHeight");
        ValidateOptionalEnum(attrs, "textAlign", AllowedTextAligns);
        ValidateOptionalEnum(attrs, "dir", AllowedDirs);
        ValidateOptionalEnum(attrs, "lineHeight", AllowedLineHeights);
    }

    private static void ValidateDirOnlyAttrs(JsonObject? attrs)
    {
        if (attrs is null) return;
        EnsureAllowedKeys(attrs, "dir");
        ValidateOptionalEnum(attrs, "dir", AllowedDirs);
    }

    private static void ValidateOptionalEnum(JsonObject obj, string key, HashSet<string> allowed)
    {
        var val = ReadOptionalString(obj, key);
        if (val is not null && !allowed.Contains(val)) throw CmsPageRules.Invalid();
    }

    private static void ValidateSafeText(string value, int maxLength)
    {
        if (value.Length > maxLength
            || value.Any(c => (char.IsControl(c) && c != '\n' && c != '\t')
                || c is >= '\u202a' and <= '\u202e' or >= '\u2066' and <= '\u2069'))
            throw CmsPageRules.Invalid();
        try { _ = new UTF8Encoding(false, true).GetByteCount(value); }
        catch (EncoderFallbackException) { throw CmsPageRules.Invalid(); }
    }

    private static void EnsureAllowedKeys(JsonObject obj, params string[] allowed)
    {
        foreach (var kv in obj)
        {
            if (!allowed.Contains(kv.Key, StringComparer.Ordinal)) throw CmsPageRules.Invalid();
        }
    }

    private static string? ReadString(JsonObject obj, string key) =>
        obj.TryGetPropertyValue(key, out var node) && node is JsonValue v && v.TryGetValue<string>(out var s) ? s : null;

    private static string? ReadOptionalString(JsonObject obj, string key)
    {
        if (!obj.TryGetPropertyValue(key, out var node) || node is null) return null;
        if (node is JsonValue v && v.TryGetValue<string>(out var s)) return s;
        throw CmsPageRules.Invalid();
    }

    private static int ReadRequiredInt(JsonObject obj, string key)
    {
        if (obj.TryGetPropertyValue(key, out var node) && node is JsonValue v && v.GetValueKind() == JsonValueKind.Number && v.TryGetValue<int>(out var i))
            return i;
        throw CmsPageRules.Invalid();
    }

    private static int? ReadOptionalInt(JsonObject obj, string key)
    {
        if (!obj.TryGetPropertyValue(key, out var node) || node is null) return null;
        if (node is JsonValue v && v.GetValueKind() == JsonValueKind.Number && v.TryGetValue<int>(out var i))
            return i;
        throw CmsPageRules.Invalid();
    }

    private static JsonObject ReadRequiredObject(JsonObject obj, string key) =>
        obj.TryGetPropertyValue(key, out var node) && node is JsonObject o ? o : throw CmsPageRules.Invalid();

    private static JsonObject? ReadOptionalObject(JsonObject obj, string key)
    {
        if (!obj.TryGetPropertyValue(key, out var node) || node is null) return null;
        return node is JsonObject o ? o : throw CmsPageRules.Invalid();
    }

    private static JsonArray? ReadArray(JsonObject obj, string key) =>
        obj.TryGetPropertyValue(key, out var node) && node is JsonArray a ? a : null;

    private static JsonArray? ReadOptionalArray(JsonObject obj, string key)
    {
        if (!obj.TryGetPropertyValue(key, out var node) || node is null) return null;
        return node is JsonArray a ? a : throw CmsPageRules.Invalid();
    }
}
