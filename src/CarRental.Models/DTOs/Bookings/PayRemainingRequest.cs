namespace CarRental.Models.DTOs.Bookings;

public class PayRemainingRequest
{
    public int? PaymentCardId { get; set; }
    public string? PaymentMethod { get; set; }
}
