using System.Globalization;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
using Shop.SharedKernel;

namespace Shop.Modules.Cms;

public sealed record DynamicFieldOption(string Value, string LabelFa, string LabelEn);

public sealed record DynamicFieldValidation(
    bool Required = false,
    decimal? Min = null,
    decimal? Max = null,
    int? MinLength = null,
    int? MaxLength = null,
    string? Pattern = null);

/// <summary>
/// Server-side allowlist validator and safe JSON merge engine for dynamic fields,
/// inspired by Parseh's DynamicAdditionalDataStore.
/// </summary>
public static partial class DynamicFieldMergeService
{
    public static readonly IReadOnlySet<string> SupportedEntities = new HashSet<string>(StringComparer.Ordinal)
    {
        "inventory",
        "serial_inventory",
        "product",
        "product_variant",
        "order",
        "customer",
        "used_item",
        "return_request",
        "ticket",
    };

    public static readonly IReadOnlySet<string> SupportedFieldTypes = new HashSet<string>(StringComparer.Ordinal)
    {
        "text",
        "textarea",
        "number",
        "money_rial",
        "percent",
        "boolean",
        "date",
        "datetime",
        "select",
        "multiselect",
        "tags",
        "phone",
        "email",
        "national_code",
        "rating",
        "color",
        "url",
        "json",
    };

    private static readonly IReadOnlySet<string> ReservedKeys = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
    {
        "id", "entitykey", "recordid", "variantid", "productid", "orderid", "customerid",
        "sku", "slug", "status", "version", "onhand", "reserved", "sourcingreserved",
        "available", "trackingmode", "issingleunit", "pricerail", "pricerial", "compareatrial",
        "sellerid", "categoryid", "brandid", "isactive", "isdigital", "featured",
        "createdat", "updatedat", "updatedby", "dynamicfields", "dynamicfieldsjson",
        "additionaldata", "attachments",
    };

    [GeneratedRegex("^[a-z][a-z0-9_]{1,62}$", RegexOptions.CultureInvariant)]
    private static partial Regex FieldKeyRegex();

    [GeneratedRegex("^[a-z][a-z0-9_-]{1,62}$", RegexOptions.CultureInvariant)]
    private static partial Regex SectionKeyRegex();

    [GeneratedRegex("^#[0-9a-fA-F]{6}$", RegexOptions.CultureInvariant)]
    private static partial Regex HexColorRegex();

    [GeneratedRegex("^\\d{4}-\\d{2}-\\d{2}$", RegexOptions.CultureInvariant)]
    private static partial Regex IsoDateRegex();

    [GeneratedRegex("^\\+?[0-9]{7,15}$", RegexOptions.CultureInvariant)]
    private static partial Regex PhoneRegex();

    [GeneratedRegex("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$", RegexOptions.CultureInvariant)]
    private static partial Regex EmailRegex();

    private static string NormalizeDigits(string input)
    {
        Span<char> buffer = stackalloc char[input.Length];
        for (var i = 0; i < input.Length; i++)
        {
            var c = input[i];
            buffer[i] = c switch
            {
                >= '۰' and <= '۹' => (char)('0' + (c - '۰')),
                >= '٠' and <= '٩' => (char)('0' + (c - '٠')),
                _ => c,
            };
        }
        return new string(buffer);
    }

    private static bool IsValidIranianNationalCode(string code)
    {
        if (code.Length != 10 || code.Any(c => c is < '0' or > '9')) return false;
        if (code.Distinct().Count() == 1) return false;
        var sum = 0;
        for (var i = 0; i < 9; i++) sum += (code[i] - '0') * (10 - i);
        var rem = sum % 11;
        var check = code[9] - '0';
        return rem < 2 ? check == rem : check == 11 - rem;
    }

    public static void ValidateEntityKey(string entityKey)
    {
        if (string.IsNullOrWhiteSpace(entityKey) || !SupportedEntities.Contains(entityKey.Trim()))
            throw new BusinessException("invalid_dynamic_entity", "Entity key is not supported.");
    }

    public static void ValidateDefinition(AdminDynamicFieldDefinition definition)
    {
        ValidateEntityKey(definition.EntityKey);
        if (string.IsNullOrWhiteSpace(definition.FieldKey) || !FieldKeyRegex().IsMatch(definition.FieldKey))
            throw new BusinessException("invalid_dynamic_field", "Field key must start with a lowercase letter and contain only a-z, 0-9, or _.");
        if (ReservedKeys.Contains(definition.FieldKey))
            throw new BusinessException("invalid_dynamic_field", $"Field key '{definition.FieldKey}' collides with a reserved column name.");
        if (string.IsNullOrWhiteSpace(definition.LabelFa) || definition.LabelFa.Trim().Length > 120)
            throw new BusinessException("invalid_dynamic_field", "Persian label is required and must be at most 120 characters.");
        if (definition.LabelEn is { Length: > 120 })
            throw new BusinessException("invalid_dynamic_field", "English label must be at most 120 characters.");
        if (definition.DescriptionFa is { Length: > 400 })
            throw new BusinessException("invalid_dynamic_field", "Description must be at most 400 characters.");
        if (!SupportedFieldTypes.Contains(definition.FieldType))
            throw new BusinessException("invalid_dynamic_field", $"Unsupported field type '{definition.FieldType}'.");
        if (string.IsNullOrWhiteSpace(definition.SectionKey) || !SectionKeyRegex().IsMatch(definition.SectionKey))
            throw new BusinessException("invalid_dynamic_field", "Section key must contain only lowercase letters, numbers, hyphens, or underscores.");

        var options = ParseOptions(definition.OptionsJson);
        if (definition.FieldType is "select" or "multiselect")
        {
            if (options.Count == 0)
                throw new BusinessException("invalid_dynamic_field", "Select and multiselect fields require at least one option.");
            var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            foreach (var opt in options)
            {
                if (string.IsNullOrWhiteSpace(opt.Value) || string.IsNullOrWhiteSpace(opt.LabelFa) || !seen.Add(opt.Value.Trim()))
                    throw new BusinessException("invalid_dynamic_field", "Options must have unique non-empty values and Persian labels.");
            }
        }

        var validation = ParseValidation(definition.ValidationJson);
        if (validation.Min.HasValue && validation.Max.HasValue && validation.Min > validation.Max)
            throw new BusinessException("invalid_dynamic_field", "Minimum cannot exceed maximum.");
        if (validation.MinLength.HasValue && validation.MaxLength.HasValue && validation.MinLength > validation.MaxLength)
            throw new BusinessException("invalid_dynamic_field", "Minimum length cannot exceed maximum length.");
        if (!string.IsNullOrWhiteSpace(validation.Pattern))
        {
            try { _ = new Regex(validation.Pattern, RegexOptions.None, TimeSpan.FromMilliseconds(100)); }
            catch (ArgumentException) { throw new BusinessException("invalid_dynamic_field", "Validation regex pattern is invalid."); }
        }
    }

    public static IReadOnlyList<DynamicFieldOption> ParseOptions(string? json)
    {
        if (string.IsNullOrWhiteSpace(json)) return [];
        try
        {
            return JsonSerializer.Deserialize<DynamicFieldOption[]>(json, new JsonSerializerOptions(JsonSerializerDefaults.Web)) ?? [];
        }
        catch (JsonException)
        {
            throw new BusinessException("invalid_dynamic_field", "OptionsJson must be a valid JSON array.");
        }
    }

    public static DynamicFieldValidation ParseValidation(string? json)
    {
        if (string.IsNullOrWhiteSpace(json)) return new();
        try
        {
            return JsonSerializer.Deserialize<DynamicFieldValidation>(json, new JsonSerializerOptions(JsonSerializerDefaults.Web)) ?? new();
        }
        catch (JsonException)
        {
            throw new BusinessException("invalid_dynamic_field", "ValidationJson must be a valid JSON object.");
        }
    }

    public static string MergePatch(
        string? existingJson,
        IReadOnlyList<AdminDynamicFieldDefinition> definitions,
        IReadOnlyDictionary<string, JsonElement> incoming,
        bool enforceRequired = false)
    {
        var root = ParseExistingObject(existingJson);
        var byKey = new Dictionary<string, AdminDynamicFieldDefinition>(StringComparer.OrdinalIgnoreCase);
        foreach (var def in definitions)
        {
            if (def.IsActive) byKey[def.FieldKey] = def;
        }

        var seenIncoming = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (var (rawKey, element) in incoming)
        {
            if (!seenIncoming.Add(rawKey))
                throw new BusinessException("invalid_dynamic_values", $"Duplicate dynamic field key '{rawKey}'.");
            if (!byKey.TryGetValue(rawKey, out var def))
                throw new BusinessException("invalid_dynamic_values", $"Unknown or inactive dynamic field '{rawKey}'.");
            if (def.ReadOnly)
                throw new BusinessException("invalid_dynamic_values", $"Dynamic field '{def.FieldKey}' is read-only.");

            var normalized = ValidateAndNormalizeValue(def, element);
            root[def.FieldKey] = normalized;
        }

        if (enforceRequired)
        {
            foreach (var def in byKey.Values)
            {
                var validation = ParseValidation(def.ValidationJson);
                if (!validation.Required) continue;
                if (!root.TryGetPropertyValue(def.FieldKey, out var node) || IsEmptyNode(node))
                    throw new BusinessException("invalid_dynamic_values", $"Required dynamic field '{def.LabelFa}' is missing.");
            }
        }

        return root.ToJsonString();
    }

    public static Dictionary<string, JsonNode?> ProjectRead(
        string? existingJson,
        IReadOnlyList<AdminDynamicFieldDefinition> definitions)
    {
        var result = new Dictionary<string, JsonNode?>(StringComparer.Ordinal);
        if (string.IsNullOrWhiteSpace(existingJson)) return result;

        JsonObject root;
        try
        {
            var parsed = JsonNode.Parse(existingJson);
            if (parsed is not JsonObject obj) return result;
            root = obj;
        }
        catch (JsonException)
        {
            return result;
        }

        foreach (var def in definitions)
        {
            if (!def.IsActive) continue;
            if (root.TryGetPropertyValue(def.FieldKey, out var node))
            {
                result[def.FieldKey] = node?.DeepClone();
            }
        }
        return result;
    }

    private static JsonObject ParseExistingObject(string? existingJson)
    {
        if (string.IsNullOrWhiteSpace(existingJson)) return new JsonObject();
        try
        {
            var node = JsonNode.Parse(existingJson);
            if (node is not JsonObject obj)
                throw new BusinessException("corrupt_dynamic_json", "Stored dynamic fields JSON must be an object.");
            return obj;
        }
        catch (JsonException)
        {
            throw new BusinessException("corrupt_dynamic_json", "Stored dynamic fields JSON is malformed.");
        }
    }

    private static bool IsEmptyNode(JsonNode? node) => node switch
    {
        null => true,
        JsonValue v when v.TryGetValue<string>(out var s) => string.IsNullOrWhiteSpace(s),
        JsonArray a => a.Count == 0,
        _ => false,
    };

    private static JsonNode? ValidateAndNormalizeValue(AdminDynamicFieldDefinition def, JsonElement element)
    {
        var validation = ParseValidation(def.ValidationJson);
        if (element.ValueKind is JsonValueKind.Null or JsonValueKind.Undefined)
        {
            if (validation.Required)
                throw new BusinessException("invalid_dynamic_values", $"Field '{def.LabelFa}' is required.");
            return null;
        }

        switch (def.FieldType)
        {
            case "text":
            case "textarea":
                if (element.ValueKind != JsonValueKind.String)
                    throw new BusinessException("invalid_dynamic_values", $"Field '{def.LabelFa}' must be text.");
                var text = element.GetString()!.Trim();
                if (text.Length == 0)
                {
                    if (validation.Required) throw new BusinessException("invalid_dynamic_values", $"Field '{def.LabelFa}' is required.");
                    return null;
                }
                var maxLen = validation.MaxLength ?? (def.FieldType == "textarea" ? 4000 : 500);
                if (text.Length > maxLen)
                    throw new BusinessException("invalid_dynamic_values", $"Field '{def.LabelFa}' exceeds maximum length of {maxLen}.");
                if (validation.MinLength.HasValue && text.Length < validation.MinLength.Value)
                    throw new BusinessException("invalid_dynamic_values", $"Field '{def.LabelFa}' must be at least {validation.MinLength.Value} characters.");
                if (!string.IsNullOrWhiteSpace(validation.Pattern) && !Regex.IsMatch(text, validation.Pattern, RegexOptions.None, TimeSpan.FromMilliseconds(100)))
                    throw new BusinessException("invalid_dynamic_values", $"Field '{def.LabelFa}' does not match the required format.");
                return JsonValue.Create(text);

            case "number":
                decimal num;
                if (element.ValueKind == JsonValueKind.Number && element.TryGetDecimal(out var parsedNum))
                    num = parsedNum;
                else if (element.ValueKind == JsonValueKind.String && decimal.TryParse(element.GetString(), NumberStyles.Number, CultureInfo.InvariantCulture, out var parsedStr))
                    num = parsedStr;
                else
                    throw new BusinessException("invalid_dynamic_values", $"Field '{def.LabelFa}' must be a valid number.");
                if (validation.Min.HasValue && num < validation.Min.Value)
                    throw new BusinessException("invalid_dynamic_values", $"Field '{def.LabelFa}' must be at least {validation.Min.Value}.");
                if (validation.Max.HasValue && num > validation.Max.Value)
                    throw new BusinessException("invalid_dynamic_values", $"Field '{def.LabelFa}' must be at most {validation.Max.Value}.");
                return JsonValue.Create(num);

            case "money_rial":
                // Integer rial serialized as decimal string to JavaScript clients.
                long rial;
                if (element.ValueKind == JsonValueKind.String && long.TryParse(element.GetString()?.Trim(), NumberStyles.AllowLeadingSign, CultureInfo.InvariantCulture, out var parsedRial))
                    rial = parsedRial;
                else if (element.ValueKind == JsonValueKind.Number && element.TryGetInt64(out var parsedLong))
                    rial = parsedLong;
                else
                    throw new BusinessException("invalid_dynamic_values", $"Field '{def.LabelFa}' must be an integer rial amount.");
                if (validation.Min.HasValue && rial < validation.Min.Value)
                    throw new BusinessException("invalid_dynamic_values", $"Field '{def.LabelFa}' is below minimum amount.");
                if (validation.Max.HasValue && rial > validation.Max.Value)
                    throw new BusinessException("invalid_dynamic_values", $"Field '{def.LabelFa}' exceeds maximum amount.");
                return JsonValue.Create(rial.ToString(CultureInfo.InvariantCulture));

            case "boolean":
                if (element.ValueKind is not (JsonValueKind.True or JsonValueKind.False))
                    throw new BusinessException("invalid_dynamic_values", $"Field '{def.LabelFa}' must be a boolean.");
                return JsonValue.Create(element.GetBoolean());

            case "date":
                if (element.ValueKind != JsonValueKind.String)
                    throw new BusinessException("invalid_dynamic_values", $"Field '{def.LabelFa}' must be an ISO date string (YYYY-MM-DD).");
                var dateText = element.GetString()!.Trim();
                if (dateText.Length == 0)
                {
                    if (validation.Required) throw new BusinessException("invalid_dynamic_values", $"Field '{def.LabelFa}' is required.");
                    return null;
                }
                if (!IsoDateRegex().IsMatch(dateText) || !DateOnly.TryParseExact(dateText, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out _))
                    throw new BusinessException("invalid_dynamic_values", $"Field '{def.LabelFa}' must be a valid date (YYYY-MM-DD).");
                return JsonValue.Create(dateText);

            case "color":
                if (element.ValueKind != JsonValueKind.String)
                    throw new BusinessException("invalid_dynamic_values", $"Field '{def.LabelFa}' must be a hex color.");
                var color = element.GetString()!.Trim();
                if (color.Length == 0)
                {
                    if (validation.Required) throw new BusinessException("invalid_dynamic_values", $"Field '{def.LabelFa}' is required.");
                    return null;
                }
                if (!HexColorRegex().IsMatch(color))
                    throw new BusinessException("invalid_dynamic_values", $"Field '{def.LabelFa}' must be a 6-digit hex color like #2563eb.");
                return JsonValue.Create(color.ToLowerInvariant());

            case "url":
                if (element.ValueKind != JsonValueKind.String)
                    throw new BusinessException("invalid_dynamic_values", $"Field '{def.LabelFa}' must be a URL.");
                var url = element.GetString()!.Trim();
                if (url.Length == 0)
                {
                    if (validation.Required) throw new BusinessException("invalid_dynamic_values", $"Field '{def.LabelFa}' is required.");
                    return null;
                }
                if (!Uri.TryCreate(url, UriKind.Absolute, out var uri) || uri.Scheme is not ("http" or "https"))
                    throw new BusinessException("invalid_dynamic_values", $"Field '{def.LabelFa}' must be a valid http(s) URL.");
                return JsonValue.Create(url);

            case "select":
                if (element.ValueKind != JsonValueKind.String)
                    throw new BusinessException("invalid_dynamic_values", $"Field '{def.LabelFa}' must be a selected option value.");
                var selected = element.GetString()!.Trim();
                if (selected.Length == 0)
                {
                    if (validation.Required) throw new BusinessException("invalid_dynamic_values", $"Field '{def.LabelFa}' is required.");
                    return null;
                }
                var allowedOptions = ParseOptions(def.OptionsJson).Select(o => o.Value).ToHashSet(StringComparer.Ordinal);
                if (!allowedOptions.Contains(selected))
                    throw new BusinessException("invalid_dynamic_values", $"Value '{selected}' is not an allowed option for '{def.LabelFa}'.");
                return JsonValue.Create(selected);

            case "multiselect":
                if (element.ValueKind != JsonValueKind.Array)
                    throw new BusinessException("invalid_dynamic_values", $"Field '{def.LabelFa}' must be an array of option values.");
                var allowedMulti = ParseOptions(def.OptionsJson).Select(o => o.Value).ToHashSet(StringComparer.Ordinal);
                var array = new JsonArray();
                var seenValues = new HashSet<string>(StringComparer.Ordinal);
                foreach (var item in element.EnumerateArray())
                {
                    if (item.ValueKind != JsonValueKind.String)
                        throw new BusinessException("invalid_dynamic_values", $"All items in '{def.LabelFa}' must be strings.");
                    var val = item.GetString()!.Trim();
                    if (!allowedMulti.Contains(val))
                        throw new BusinessException("invalid_dynamic_values", $"Value '{val}' is not an allowed option for '{def.LabelFa}'.");
                    if (seenValues.Add(val)) array.Add(val);
                }
                if (validation.Required && array.Count == 0)
                    throw new BusinessException("invalid_dynamic_values", $"Field '{def.LabelFa}' requires at least one selection.");
                return array;

            case "percent":
                decimal pct;
                if (element.ValueKind == JsonValueKind.Number && element.TryGetDecimal(out var parsedPct))
                    pct = parsedPct;
                else if (element.ValueKind == JsonValueKind.String && decimal.TryParse(element.GetString(), NumberStyles.Number, CultureInfo.InvariantCulture, out var parsedPctStr))
                    pct = parsedPctStr;
                else
                    throw new BusinessException("invalid_dynamic_values", $"Field '{def.LabelFa}' must be a valid percentage (0-100).");
                var minPct = validation.Min ?? 0m;
                var maxPct = validation.Max ?? 100m;
                if (pct < minPct || pct > maxPct)
                    throw new BusinessException("invalid_dynamic_values", $"Field '{def.LabelFa}' must be between {minPct} and {maxPct}.");
                return JsonValue.Create(pct);

            case "rating":
                int stars;
                if (element.ValueKind == JsonValueKind.Number && element.TryGetInt32(out var parsedStars))
                    stars = parsedStars;
                else if (element.ValueKind == JsonValueKind.String && int.TryParse(element.GetString(), NumberStyles.Integer, CultureInfo.InvariantCulture, out var parsedStarsStr))
                    stars = parsedStarsStr;
                else
                    throw new BusinessException("invalid_dynamic_values", $"Field '{def.LabelFa}' must be an integer rating from 1 to 5.");
                if (stars is < 1 or > 5)
                    throw new BusinessException("invalid_dynamic_values", $"Field '{def.LabelFa}' must be between 1 and 5.");
                return JsonValue.Create(stars);

            case "datetime":
                if (element.ValueKind != JsonValueKind.String)
                    throw new BusinessException("invalid_dynamic_values", $"Field '{def.LabelFa}' must be an ISO date-time string.");
                var dtText = element.GetString()!.Trim();
                if (dtText.Length == 0)
                {
                    if (validation.Required) throw new BusinessException("invalid_dynamic_values", $"Field '{def.LabelFa}' is required.");
                    return null;
                }
                if (!DateTimeOffset.TryParse(dtText, CultureInfo.InvariantCulture, DateTimeStyles.RoundtripKind, out _))
                    throw new BusinessException("invalid_dynamic_values", $"Field '{def.LabelFa}' must be a valid date-time.");
                return JsonValue.Create(dtText);

            case "phone":
                if (element.ValueKind != JsonValueKind.String)
                    throw new BusinessException("invalid_dynamic_values", $"Field '{def.LabelFa}' must be a phone number.");
                var phone = NormalizeDigits(element.GetString()!).Replace(" ", "").Replace("-", "").Trim();
                if (phone.Length == 0)
                {
                    if (validation.Required) throw new BusinessException("invalid_dynamic_values", $"Field '{def.LabelFa}' is required.");
                    return null;
                }
                if (!PhoneRegex().IsMatch(phone))
                    throw new BusinessException("invalid_dynamic_values", $"Field '{def.LabelFa}' must be a valid phone number.");
                return JsonValue.Create(phone);

            case "email":
                if (element.ValueKind != JsonValueKind.String)
                    throw new BusinessException("invalid_dynamic_values", $"Field '{def.LabelFa}' must be an email address.");
                var email = element.GetString()!.Trim().ToLowerInvariant();
                if (email.Length == 0)
                {
                    if (validation.Required) throw new BusinessException("invalid_dynamic_values", $"Field '{def.LabelFa}' is required.");
                    return null;
                }
                if (email.Length > 254 || !EmailRegex().IsMatch(email))
                    throw new BusinessException("invalid_dynamic_values", $"Field '{def.LabelFa}' must be a valid email address.");
                return JsonValue.Create(email);

            case "national_code":
                if (element.ValueKind != JsonValueKind.String)
                    throw new BusinessException("invalid_dynamic_values", $"Field '{def.LabelFa}' must be a 10-digit national code.");
                var code = NormalizeDigits(element.GetString()!).Replace("-", "").Trim();
                if (code.Length == 0)
                {
                    if (validation.Required) throw new BusinessException("invalid_dynamic_values", $"Field '{def.LabelFa}' is required.");
                    return null;
                }
                if (!IsValidIranianNationalCode(code))
                    throw new BusinessException("invalid_dynamic_values", $"Field '{def.LabelFa}' is not a valid Iranian national code.");
                return JsonValue.Create(code);

            case "tags":
                if (element.ValueKind != JsonValueKind.Array)
                    throw new BusinessException("invalid_dynamic_values", $"Field '{def.LabelFa}' must be an array of tags.");
                var tagsArray = new JsonArray();
                var seenTags = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
                foreach (var item in element.EnumerateArray())
                {
                    if (item.ValueKind != JsonValueKind.String)
                        throw new BusinessException("invalid_dynamic_values", $"All tags in '{def.LabelFa}' must be strings.");
                    var tag = item.GetString()!.Trim();
                    if (tag.Length is < 1 or > 60) continue;
                    if (seenTags.Add(tag)) tagsArray.Add(tag);
                    if (tagsArray.Count >= 30) break;
                }
                if (validation.Required && tagsArray.Count == 0)
                    throw new BusinessException("invalid_dynamic_values", $"Field '{def.LabelFa}' requires at least one tag.");
                return tagsArray;

            case "json":
                if (element.ValueKind == JsonValueKind.String)
                {
                    var rawJson = element.GetString()!.Trim();
                    if (rawJson.Length == 0)
                    {
                        if (validation.Required) throw new BusinessException("invalid_dynamic_values", $"Field '{def.LabelFa}' is required.");
                        return null;
                    }
                    if (rawJson.Length > 16000)
                        throw new BusinessException("invalid_dynamic_values", $"Field '{def.LabelFa}' exceeds maximum JSON size.");
                    try { return JsonNode.Parse(rawJson); }
                    catch (JsonException) { throw new BusinessException("invalid_dynamic_values", $"Field '{def.LabelFa}' must contain valid JSON."); }
                }
                if (element.ValueKind is JsonValueKind.Object or JsonValueKind.Array)
                {
                    var rawText = element.GetRawText();
                    if (rawText.Length > 16000)
                        throw new BusinessException("invalid_dynamic_values", $"Field '{def.LabelFa}' exceeds maximum JSON size.");
                    return JsonNode.Parse(rawText);
                }
                throw new BusinessException("invalid_dynamic_values", $"Field '{def.LabelFa}' must be valid JSON.");

            default:
                throw new BusinessException("invalid_dynamic_field", $"Unsupported field type '{def.FieldType}'.");
        }
    }
}
