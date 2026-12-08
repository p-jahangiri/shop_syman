using System.Text.Json.Nodes;
using Shop.Modules.Cms;
using Shop.SharedKernel;
using Xunit;

namespace Shop.Tests;

public sealed class CmsRichTextTests
{
    private static readonly string CatalogImage = "/media/catalog/" + new string('a', 32) + "/card.webp";
    private static readonly string ExternalImage = "https://cdn.example.com/page-banner.webp";
    private static readonly string CustomSticker = "/media/catalog/" + new string('b', 32) + "/thumb.webp";

    private static JsonObject SampleRichDoc() => (JsonObject)JsonNode.Parse($$"""
    {
      "type": "doc",
      "content": [
        { "type": "sticker", "attrs": { "stickerId": "promo-sale", "size": "lg", "align": "center", "label": "تخفیف ویژه" } },
        {
          "type": "heading",
          "attrs": { "level": 2, "textAlign": "right", "dir": "rtl" },
          "content": [
            {
              "type": "text",
              "text": "راهنمای کامل سایمان ✨",
              "marks": [
                { "type": "textStyle", "attrs": { "fontFamily": "Lalezar", "fontSize": "28px", "color": "#2563eb" } }
              ]
            }
          ]
        },
        {
          "type": "paragraph",
          "content": [
            { "type": "text", "text": "همراه با " },
            { "type": "inlineSticker", "attrs": { "stickerId": "trust-original", "size": "sm" } },
            {
              "type": "text",
              "text": " مشاهده کالاها",
              "marks": [
                { "type": "bold" },
                { "type": "highlight", "attrs": { "color": "#fef08a" } },
                { "type": "link", "attrs": { "href": "/catalog" } }
              ]
            }
          ]
        },
        { "type": "image", "attrs": { "src": "{{CatalogImage}}", "alt": "تصویر لوکال", "width": "75%", "align": "center", "rounded": true } },
        { "type": "image", "attrs": { "src": "{{ExternalImage}}", "alt": "تصویر لینک", "width": "100%", "align": "center", "rounded": false } },
        { "type": "sticker", "attrs": { "src": "{{CustomSticker}}", "label": "استیکر اختصاصی", "size": "md", "align": "center" } },
        {
          "type": "callout",
          "attrs": { "tone": "tip", "title": "نکته" },
          "content": [
            { "type": "paragraph", "content": [ { "type": "text", "text": "گارانتی معتبر است." } ] }
          ]
        },
        {
          "type": "table",
          "content": [
            {
              "type": "tableRow",
              "content": [
                { "type": "tableHeader", "content": [ { "type": "paragraph", "content": [ { "type": "text", "text": "بخش" } ] } ] },
                { "type": "tableCell", "content": [ { "type": "paragraph", "content": [ { "type": "text", "text": "توضیح" } ] } ] }
              ]
            }
          ]
        }
      ]
    }
    """)!;

    [Fact]
    public void RichTextPagePassesValidationRoundTripsAndExtractsImageReferences()
    {
        var block = new CmsPageBlock(new string('c', 32), "RichText", "All", Heading: "بخش اصلی", RichDoc: SampleRichDoc());
        var enBlock = new CmsPageBlock(new string('d', 32), "RichText", "All", Heading: "Main", RichDoc: (JsonObject)JsonNode.Parse("""
        { "type": "doc", "content": [ { "type": "paragraph", "content": [ { "type": "text", "text": "Hello 🎉" } ] } ] }
        """)!);

        var content = new CmsPageContent(
            new("صفحه پیشرفته", "توضیح", [block]),
            new("Rich Page", "Description", [enBlock]));

        CmsPageRules.Content(content, true);

        var serialized = CmsPageRules.Serialize(content);
        var roundTripped = CmsPageRules.Read<CmsPageContent>(serialized);
        Assert.Equal(serialized, CmsPageRules.Serialize(roundTripped));

        var refs = CmsImageReferences.Page(content);
        Assert.Contains(CatalogImage, refs);
        Assert.Contains(ExternalImage, refs);
        Assert.Contains(CustomSticker, refs);
    }

    [Theory]
    [InlineData("""{ "type": "doc", "content": [ { "type": "paragraph" } ] }""")]
    [InlineData("""{ "type": "doc", "content": [ { "type": "paragraph", "content": [ { "type": "text", "text": "x", "marks": [ { "type": "textStyle", "attrs": { "fontFamily": "EvilFont" } } ] } ] } ] }""")]
    [InlineData("""{ "type": "doc", "content": [ { "type": "paragraph", "content": [ { "type": "text", "text": "x", "marks": [ { "type": "textStyle", "attrs": { "color": "expression(1)" } } ] } ] } ] }""")]
    [InlineData("""{ "type": "doc", "content": [ { "type": "paragraph", "content": [ { "type": "text", "text": "x", "marks": [ { "type": "link", "attrs": { "href": "javascript:alert(1)" } } ] } ] } ] }""")]
    [InlineData("""{ "type": "doc", "content": [ { "type": "image", "attrs": { "src": "http://insecure.example/x.png" } } ] }""")]
    [InlineData("""{ "type": "doc", "content": [ { "type": "sticker", "attrs": { "stickerId": "unknown-sticker" } } ] }""")]
    [InlineData("""{ "type": "doc", "content": [ { "type": "sticker", "attrs": { "stickerId": "promo-sale", "src": "https://cdn.example.com/a.webp" } } ] }""")]
    [InlineData("""{ "type": "doc", "content": [ { "type": "script", "content": [] } ] }""")]
    public void RichTextValidatorRejectsUnsafeOrMalformedDocuments(string json)
    {
        var doc = (JsonObject)JsonNode.Parse(json)!;
        Assert.Throws<BusinessException>(() => CmsRichTextRules.Validate(doc));
    }

    [Fact]
    public void LegacyTextBlocksRemainUnchangedAndStillRejectRichDocField()
    {
        var bad = new CmsPageBlock(new string('e', 32), "Text", "All", Heading: "h", Text: "body", RichDoc: SampleRichDoc());
        var content = new CmsPageContent(new("تست", "", [bad]), new("Test", "", []));
        Assert.Throws<BusinessException>(() => CmsPageRules.Content(content, false));
    }

    [Fact]
    public void RichTextAcceptsPixelResizedMediaEmojisAndLineHeightWhileRejectingOutOfRangeSizes()
    {
        var resized = (JsonObject)JsonNode.Parse($$"""
        {
          "type": "doc",
          "content": [
            {
              "type": "paragraph",
              "attrs": { "dir": "rtl", "lineHeight": "1.75" },
              "content": [
                { "type": "text", "text": "تخفیف " },
                { "type": "emoji", "attrs": { "native": "🔥", "sizePx": 64, "label": "fire" } },
                { "type": "inlineSticker", "attrs": { "stickerId": "promo-hot", "size": "md", "widthPx": 160 } }
              ]
            },
            { "type": "image", "attrs": { "src": "{{CatalogImage}}", "alt": "resized", "width": "420px", "align": "center", "rounded": true } },
            { "type": "sticker", "attrs": { "stickerId": "trust-original", "size": "lg", "widthPx": 220, "align": "center" } }
          ]
        }
        """)!;
        CmsRichTextRules.Validate(resized);

        foreach (var badJson in new[]
        {
            $$"""{ "type": "doc", "content": [ { "type": "image", "attrs": { "src": "{{CatalogImage}}", "width": "20px" } } ] }""",
            $$"""{ "type": "doc", "content": [ { "type": "image", "attrs": { "src": "{{CatalogImage}}", "width": "4000px" } } ] }""",
            """{ "type": "doc", "content": [ { "type": "sticker", "attrs": { "stickerId": "promo-sale", "widthPx": 12 } } ] }""",
            """{ "type": "doc", "content": [ { "type": "paragraph", "content": [ { "type": "emoji", "attrs": { "native": "🔥", "sizePx": 300 } } ] } ] }""",
            """{ "type": "doc", "content": [ { "type": "paragraph", "attrs": { "lineHeight": "9" }, "content": [ { "type": "text", "text": "x" } ] } ] }""",
        })
        {
            Assert.Throws<BusinessException>(() => CmsRichTextRules.Validate((JsonObject)JsonNode.Parse(badJson)!));
        }
    }
}
