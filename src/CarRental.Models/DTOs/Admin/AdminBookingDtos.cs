using System;
using System.Collections.Generic;
using CarRental.Models.DTOs.Bookings;

namespace CarRental.Models.DTOs.Admin;

public class AdminBookingFilterDto
{
    public string? Status { get; set; }
    public string? SearchTerm { get; set; }
    public int Page { get; set; } = 1;
    public int PageSize { get; set; } = 20;
}

public class AdminBookingMetricsDto
{
    public int TotalBookings { get; set; }
    public int PendingCount { get; set; }
    public int AcceptedCount { get; set; }
    public int OngoingCount { get; set; }
    public int CompletedCount { get; set; }
    public int CancelledOrExpiredCount { get; set; }
    public int DisputedCount { get; set; }
}

public class AdminBookingListItemDto
{
    public int BookingId { get; set; }
    public string VehicleName { get; set; } = string.Empty;
    public string? LicensePlate { get; set; }
    public string RenterName { get; set; } = string.Empty;
    public string? RenterPhone { get; set; }
    public string OwnerName { get; set; } = string.Empty;
    public string? OwnerPhone { get; set; }
    public DateTime StartDate { get; set; }
    public DateTime EndDate { get; set; }
    public int RentalDays { get; set; }
    public decimal PriceLockedTotal { get; set; }
    public decimal DepositAmount { get; set; }
    public string? DepositStatus { get; set; }
    public string Status { get; set; } = string.Empty;
    public bool HasDispute { get; set; }
    public string? DisputeStatus { get; set; }
    public DateTime CreatedAt { get; set; }
}

public class AdminBookingTransactionDto
{
    public int TransactionId { get; set; }
    public string TransactionType { get; set; } = string.Empty;
    public decimal Amount { get; set; }
    public string Status { get; set; } = string.Empty;
    public string? ReferenceCode { get; set; }
    public DateTime CreatedAt { get; set; }
}

public class AdminBookingDisputeDto
{
    public int DisputeId { get; set; }
    public string RaiserName { get; set; } = string.Empty;
    public string RaiserRole { get; set; } = string.Empty;
    public string? Category { get; set; }
    public decimal? ProposedAmount { get; set; }
    public string Description { get; set; } = string.Empty;
    public string? EvidenceImage { get; set; }
    public string Status { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
    public string? ResolverName { get; set; }
    public DateTime? ResolvedAt { get; set; }
    public string? ResolutionAction { get; set; }
    public string? ResolutionNotes { get; set; }
}

public class AdminBookingDetailDto
{
    public int BookingId { get; set; }
    public int ListingId { get; set; }
    public int VehicleId { get; set; }
    public string VehicleName { get; set; } = string.Empty;
    public string? LicensePlate { get; set; }
    public string? CoverImageUrl { get; set; }
    public string? City { get; set; }
    public string? District { get; set; }

    public string RenterId { get; set; } = string.Empty;
    public string RenterName { get; set; } = string.Empty;
    public string? RenterPhone { get; set; }
    public string? RenterEmail { get; set; }

    public string OwnerId { get; set; } = string.Empty;
    public string OwnerName { get; set; } = string.Empty;
    public string? OwnerPhone { get; set; }
    public string? OwnerEmail { get; set; }

    public DateTime StartDate { get; set; }
    public DateTime EndDate { get; set; }
    public int RentalDays { get; set; }
    public string Status { get; set; } = string.Empty;
    public decimal PriceLockedTotal { get; set; }
    public decimal DepositAmount { get; set; }
    public decimal? PricePerDayAtBooking { get; set; }
    public decimal? RentalSubtotal { get; set; }
    public decimal? DeliveryFee { get; set; }
    public decimal? InsuranceFee { get; set; }
    public decimal? PlatformFeeAmount { get; set; }
    public decimal? OwnerNetAmount { get; set; }
    public string? DepositStatus { get; set; }
    public string? DepositReferenceCode { get; set; }
    public DateTime? DepositPaidAt { get; set; }

    public DateTime CreatedAt { get; set; }
    public DateTime? TermsAcceptedAt { get; set; }
    public DateTime ResponseDeadline { get; set; }
    public DateTime? AcceptedAt { get; set; }
    public DateTime? RespondedAt { get; set; }
    public string? RejectReason { get; set; }
    public DateTime? CompletedAt { get; set; }
    public DateTime? CancelledAt { get; set; }
    public string? CancelledBy { get; set; }
    public string? CancelReason { get; set; }

    public List<HandoverConfirmationDto> Handovers { get; set; } = new();
    public List<AdminBookingTransactionDto> Transactions { get; set; } = new();
    public List<AdminBookingDisputeDto> Disputes { get; set; } = new();
}
