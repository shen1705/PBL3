using System;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using CarRental.Data;
using CarRental.Models.Common;
using CarRental.Models.Constants;
using CarRental.Models.DTOs;
using CarRental.Models.DTOs.Admin;
using CarRental.Models.DTOs.Bookings;
using CarRental.Services.Infrastructure;
using CarRental.Services.Vehicles;
using Microsoft.EntityFrameworkCore;

namespace CarRental.Services.Admin;

public class AdminBookingService : IAdminBookingService
{
    private readonly ApplicationDbContext _db;

    public AdminBookingService(ApplicationDbContext db)
    {
        _db = db;
    }

    public async Task<ServiceResult<AdminBookingMetricsDto>> GetBookingMetricsAsync(CancellationToken ct = default)
    {
        var query = _db.Bookings.AsNoTracking();
        var metrics = new AdminBookingMetricsDto
        {
            TotalBookings = await query.CountAsync(ct),
            PendingCount = await query.CountAsync(b => b.Status == BookingStatuses.Pending, ct),
            AcceptedCount = await query.CountAsync(b => b.Status == BookingStatuses.Accepted, ct),
            OngoingCount = await query.CountAsync(b => b.Status == BookingStatuses.Ongoing, ct),
            CompletedCount = await query.CountAsync(b => b.Status == BookingStatuses.Completed, ct),
            CancelledOrExpiredCount = await query.CountAsync(
                b => b.Status == BookingStatuses.Cancelled ||
                     b.Status == BookingStatuses.Expired ||
                     b.Status == BookingStatuses.Rejected,
                ct),
            DisputedCount = await query.CountAsync(b => b.Disputes.Any(d => d.Status == DisputeStatuses.Open), ct)
        };

        return ServiceResult<AdminBookingMetricsDto>.Success(metrics);
    }

    public async Task<ServiceResult<PagedResult<AdminBookingListItemDto>>> GetBookingsAsync(AdminBookingFilterDto filter, CancellationToken ct = default)
    {
        var page = Math.Max(1, filter.Page);
        var pageSize = Math.Clamp(filter.PageSize, 1, 100);

        var query = _db.Bookings
            .AsNoTracking()
            .Include(b => b.Renter)
            .Include(b => b.Vehicle)
                .ThenInclude(v => v.Owner)
            .Include(b => b.Payment)
            .Include(b => b.SourceHold)
            .Include(b => b.Disputes)
            .AsQueryable();

        if (!string.IsNullOrWhiteSpace(filter.Status) && filter.Status != "all")
        {
            if (filter.Status == "Disputed")
            {
                query = query.Where(b => b.Disputes.Any(d => d.Status == DisputeStatuses.Open));
            }
            else
            {
                query = query.Where(b => b.Status == filter.Status);
            }
        }

        if (!string.IsNullOrWhiteSpace(filter.SearchTerm))
        {
            var term = filter.SearchTerm.Trim();
            var normalizedId = term.Replace("#BK-", "", StringComparison.OrdinalIgnoreCase).Trim();
            bool isId = int.TryParse(normalizedId, out int parsedId);

            query = query.Where(b =>
                (isId && b.BookingId == parsedId) ||
                (b.Vehicle.LicensePlate != null && b.Vehicle.LicensePlate.Contains(term)) ||
                b.Vehicle.Brand.Contains(term) ||
                b.Vehicle.Model.Contains(term) ||
                (b.Renter.FullName != null && b.Renter.FullName.Contains(term)) ||
                (b.Renter.UserName != null && b.Renter.UserName.Contains(term)) ||
                (b.Vehicle.Owner.FullName != null && b.Vehicle.Owner.FullName.Contains(term)));
        }

        var totalCount = await query.CountAsync(ct);

        var items = await query
            .OrderByDescending(b => b.CreatedAt)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(b => new AdminBookingListItemDto
            {
                BookingId = b.BookingId,
                VehicleName = $"{b.Vehicle.Brand} {b.Vehicle.Model} {b.Vehicle.Year}",
                LicensePlate = b.Vehicle.LicensePlate,
                RenterName = b.Renter.FullName ?? b.Renter.UserName ?? "Khách thuê",
                RenterPhone = b.Renter.PhoneNumber,
                OwnerName = b.Vehicle.Owner.FullName ?? b.Vehicle.Owner.UserName ?? "Chủ xe",
                OwnerPhone = b.Vehicle.Owner.PhoneNumber,
                StartDate = b.StartDate,
                EndDate = b.EndDate,
                RentalDays = b.RentalDays,
                PriceLockedTotal = b.PriceLockedTotal,
                DepositAmount = b.DepositAmount,
                DepositStatus = b.Payment != null ? b.Payment.DepositStatus : (b.SourceHold != null ? b.SourceHold.Status : null),
                Status = b.Status,
                HasDispute = b.Disputes.Any(d => d.Status == DisputeStatuses.Open),
                DisputeStatus = b.Disputes.OrderByDescending(d => d.CreatedAt).Select(d => d.Status).FirstOrDefault(),
                CreatedAt = b.CreatedAt
            })
            .ToListAsync(ct);

        return ServiceResult<PagedResult<AdminBookingListItemDto>>.Success(
            PagedResult<AdminBookingListItemDto>.Create(items, totalCount, page, pageSize));
    }

    public async Task<ServiceResult<AdminBookingDetailDto>> GetBookingByIdAsync(int bookingId, CancellationToken ct = default)
    {
        var booking = await _db.Bookings
            .AsNoTracking()
            .Include(b => b.Renter)
            .Include(b => b.Vehicle)
                .ThenInclude(v => v.Owner)
            .Include(b => b.Listing)
                .ThenInclude(l => l.Images)
            .Include(b => b.SourceHold)
            .Include(b => b.Payment)
                .ThenInclude(p => p!.Transactions)
            .Include(b => b.HandoverConfirmations)
                .ThenInclude(h => h.Confirmer)
            .Include(b => b.Disputes)
                .ThenInclude(d => d.Raiser)
            .Include(b => b.Disputes)
                .ThenInclude(d => d.Resolver)
            .FirstOrDefaultAsync(b => b.BookingId == bookingId, ct);

        if (booking == null)
            return ServiceResult<AdminBookingDetailDto>.Fail("Không tìm thấy đơn thuê xe.", ErrorCodes.NotFound);

        var firstImg = booking.Listing?.Images
            .OrderByDescending(i => i.IsCover)
            .ThenBy(i => i.SortOrder)
            .Select(i => i.ImagePath)
            .FirstOrDefault();

        var coverUrl = VehicleImageResolver.Resolve(firstImg, booking.Vehicle.Brand, booking.Vehicle.Model);
        var depositTx = booking.Payment?.Transactions
            .Where(t => t.TransactionType == MockTransactionTypes.Deposit && t.Status == MockTransactionStatuses.Succeeded)
            .OrderByDescending(t => t.CreatedAt)
            .FirstOrDefault();

        var dto = new AdminBookingDetailDto
        {
            BookingId = booking.BookingId,
            ListingId = booking.ListingId,
            VehicleId = booking.VehicleId,
            VehicleName = $"{booking.Vehicle.Brand} {booking.Vehicle.Model} {booking.Vehicle.Year}",
            LicensePlate = booking.Vehicle.LicensePlate,
            CoverImageUrl = coverUrl,
            City = booking.Listing?.City,
            District = booking.Listing?.District,
            RenterId = booking.RenterId,
            RenterName = booking.Renter?.FullName ?? booking.Renter?.UserName ?? "Khách thuê",
            RenterPhone = booking.Renter?.PhoneNumber,
            RenterEmail = booking.Renter?.Email,
            OwnerId = booking.Vehicle.OwnerId,
            OwnerName = booking.Vehicle.Owner?.FullName ?? booking.Vehicle.Owner?.UserName ?? "Chủ xe",
            OwnerPhone = booking.Vehicle.Owner?.PhoneNumber,
            OwnerEmail = booking.Vehicle.Owner?.Email,
            StartDate = booking.StartDate,
            EndDate = booking.EndDate,
            RentalDays = booking.RentalDays,
            Status = booking.Status,
            PriceLockedTotal = booking.PriceLockedTotal,
            DepositAmount = booking.DepositAmount,
            PricePerDayAtBooking = booking.PricePerDayAtBooking,
            RentalSubtotal = booking.RentalSubtotal,
            DeliveryFee = booking.DeliveryFee,
            InsuranceFee = booking.InsuranceFee,
            PlatformFeeAmount = booking.Payment?.CommissionAmount,
            OwnerNetAmount = booking.Payment?.CommissionAmount.HasValue == true
                ? booking.PriceLockedTotal - booking.Payment.CommissionAmount.Value
                : null,
            DepositStatus = booking.Payment?.DepositStatus ?? booking.SourceHold?.Status,
            DepositReferenceCode = depositTx?.ReferenceCode,
            DepositPaidAt = depositTx?.CreatedAt,
            CreatedAt = booking.CreatedAt,
            TermsAcceptedAt = booking.TermsAcceptedAt,
            ResponseDeadline = booking.ResponseDeadline,
            AcceptedAt = booking.AcceptedAt,
            RespondedAt = booking.RespondedAt,
            RejectReason = booking.RejectReason,
            CompletedAt = booking.CompletedAt,
            CancelledAt = booking.CancelledAt,
            CancelledBy = booking.CancelledBy,
            CancelReason = booking.CancelReason,
            Handovers = booking.HandoverConfirmations
                .OrderBy(h => h.ConfirmedAt)
                .Select(h => new HandoverConfirmationDto
                {
                    ConfirmationId = h.ConfirmationId,
                    BookingId = h.BookingId,
                    Type = h.Type,
                    ConfirmedBy = h.ConfirmedBy,
                    ConfirmerName = h.Confirmer?.FullName ?? h.Confirmer?.UserName ?? "Thành viên",
                    ConfirmedAt = h.ConfirmedAt,
                    Odometer = h.Odometer,
                    FuelLevel = h.FuelLevel,
                    Notes = h.Notes,
                    RemainingPaymentMethod = h.RemainingPaymentMethod
                }).ToList(),
            Transactions = (booking.Payment?.Transactions ?? Enumerable.Empty<CarRental.Models.Entities.MockBankTransaction>())
                .OrderByDescending(t => t.CreatedAt)
                .Select(t => new AdminBookingTransactionDto
                {
                    TransactionId = t.TransactionId,
                    TransactionType = t.TransactionType,
                    Amount = t.Amount,
                    Status = t.Status,
                    ReferenceCode = t.ReferenceCode,
                    CreatedAt = t.CreatedAt
                }).ToList(),
            Disputes = booking.Disputes
                .OrderByDescending(d => d.CreatedAt)
                .Select(d => new AdminBookingDisputeDto
                {
                    DisputeId = d.DisputeId,
                    RaiserName = d.Raiser?.FullName ?? d.Raiser?.UserName ?? "Người dùng",
                    RaiserRole = d.RaisedBy == booking.RenterId ? "Người thuê" : "Chủ xe",
                    Category = d.Category,
                    ProposedAmount = d.ProposedAmount,
                    Description = d.Description,
                    EvidenceImage = d.EvidenceImage,
                    Status = d.Status,
                    CreatedAt = d.CreatedAt,
                    ResolverName = d.Resolver?.FullName ?? d.Resolver?.UserName,
                    ResolvedAt = d.ResolvedAt,
                    ResolutionAction = d.ResolutionAction,
                    ResolutionNotes = d.ResolutionNotes
                }).ToList()
        };

        return ServiceResult<AdminBookingDetailDto>.Success(dto);
    }
}
