namespace ShopSmart.Domain.Enums;

public enum UserRole
{
    SuperAdmin,
    ShopOwner,
    ShopStaff
}

public enum PaymentMethod
{
    Cash,
    UPI,
    Card,
    Split,
    Credit
}

public enum PurchaseStatus
{
    Completed,
    Cancelled
}

public enum SaleStatus
{
    Completed,
    Cancelled
}

public enum StockTransactionType
{
    OpeningStock,
    Purchase,
    Sale,
    PurchaseReturn,
    SalesReturn,
    Damage,
    MissingStock,
    Adjustment,
    SaleCancellation,
    PurchaseCancellation
}

