namespace Shop.Modules.Cms;

public sealed class AdminDynamicFieldDefinition
{
    public string Id { get; set; } = Guid.NewGuid().ToString("N");
    public string EntityKey { get; set; } = "";
    public string FieldKey { get; set; } = "";
    public string LabelFa { get; set; } = "";
    public string LabelEn { get; set; } = "";
    public string DescriptionFa { get; set; } = "";
    public string FieldType { get; set; } = "text";
    public string OptionsJson { get; set; } = "[]";
    public string ValidationJson { get; set; } = "{}";
    public string? DefaultValueJson { get; set; }
    public string SectionKey { get; set; } = "general";
    public bool ShowInTable { get; set; } = true;
    public bool ShowInForm { get; set; } = true;
    public bool Filterable { get; set; } = true;
    public bool Sortable { get; set; }
    public bool ReadOnly { get; set; }
    public string? RequiredPermission { get; set; }
    public int SortOrder { get; set; }
    public bool IsActive { get; set; } = true;
    public string UpdatedBy { get; set; } = "";
    public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;
    public byte[] Version { get; set; } = [];
}

public sealed class AdminGridLayout
{
    public string Id { get; set; } = Guid.NewGuid().ToString("N");
    public string GridKey { get; set; } = "";
    public string? OwnerUserId { get; set; }
    public string LayoutName { get; set; } = "";
    public string LayoutJson { get; set; } = "{}";
    public bool IsDefault { get; set; }
    public string UpdatedBy { get; set; } = "";
    public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;
    public byte[] Version { get; set; } = [];
}

public sealed class AdminMenuConfig
{
    public string Id { get; set; } = "default";
    public string ConfigJson { get; set; } = "{}";
    public string UpdatedBy { get; set; } = "";
    public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;
    public byte[] Version { get; set; } = [];
}

public sealed class DynamicRecordValue
{
    public string EntityKey { get; set; } = "";
    public string RecordId { get; set; } = "";
    public string DynamicFieldsJson { get; set; } = "{}";
    public string UpdatedBy { get; set; } = "";
    public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;
    public byte[] Version { get; set; } = [];
}
