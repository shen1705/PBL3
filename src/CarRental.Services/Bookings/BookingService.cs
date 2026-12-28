using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using CarRental.Data;
using CarRental.Models.Common;
using CarRental.Models.Constants;
using CarRental.Models.DTOs.Bookings;
using CarRental.Models.DTOs.Vehicles;
using CarRental.Models.Entities;
using CarRental.Services.Abstractions;
using CarRental.Services.Availability;
using CarRental.Services.Notifications;
using CarRental.Services.Vehicles;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace CarRental.Services.Bookings;

public class BookingService : IBookingService
{
    private readonly ApplicationDbContext _db;
    private readonly IVehicleAvailabilityService _availabilityService;
    private readonly INotificationService _notificationService;
    private readonly IClock _clock;
    private readonly ILogger<BookingService> _logger;

    public BookingService(
        ApplicationDbContext db,
        IVehicleAvailabilityService availabilityService,
        INotificationService notificationService,
        IClock clock,
        ILogger<BookingService> logger)
    {
        _db = db;
        _availabilityService = availabilityService;
        _notificationService = notificationService;
        _clock = clock;
        _logger = logger;
    }

    private static string? GetFirstImage(VehicleListing? listing)
    {
        return listing?.Images?
            .OrderByDescending(i => i.IsCover)
            .ThenBy(i => i.SortOrder)
            .FirstOrDefault()?.ImagePath;
    }

    public async Task<ServiceResult<BookingPriceCalculationDto>> CalculatePriceAsync(
        BookingPriceCalculationRequest request,
        CancellationToken ct = default)
    {
        if (request.EndDate <= request.StartDate)
            return ServiceResult<BookingPriceCalculationDto>.Fail("Ngày kết thúc phải sau ngày bắt đầu.", ErrorCodes.Validation);

        var listing = await _db.VehicleListings.AsNoTracking()
            .Include(l => l.Vehicle)
            .FirstOrDefaultAsync(l => l.ListingId == request.ListingId, ct);

        if (listing == null)
            return ServiceResult<BookingPriceCalculationDto>.Fail("Không tìm thấy thông tin tin đăng xe.", ErrorCodes.NotFound);

        // Tính số ngày thuê theo lịch (bao gồm cả ngày nhận xe và ngày trả xe)
        int rentalDays = (int)Math.Round((request.EndDate.Date - request.StartDate.Date).TotalDays) + 1;
        if (rentalDays < 1) rentalDays = 1;

        decimal rentalSubtotal = listing.PricePerDay * rentalDays;
        decimal deliveryFee = string.Equals(request.DeliveryMethod, "delivery", StringComparison.OrdinalIgnoreCase) ? 100_000m : 0m;
        decimal insuranceFee = 50_000m * rentalDays;
        decimal total = rentalSubtotal + deliveryFee + insuranceFee;
        decimal depositAmount = Math.Round(total * BusinessRules.DepositRate);
        decimal remaining = total - depositAmount;

        var dto = new BookingPriceCalculationDto
        {
            ListingId = listing.ListingId,
            VehicleId = listing.VehicleId,
            VehicleName = $"{listing.Vehicle.Brand} {listing.Vehicle.Model} {listing.Vehicle.Year}",
            PricePerDay = listing.PricePerDay,
            RentalDays = rentalDays,
            RentalSubtotal = rentalSubtotal,
            DeliveryFee = deliveryFee,
            InsuranceFee = insuranceFee,
            PriceLockedTotal = total,
            DepositRate = BusinessRules.DepositRate,
            DepositAmount = depositAmount,
            RemainingAmount = remaining
        };

        return ServiceResult<BookingPriceCalculationDto>.Success(dto);
    }

    public async Task<ServiceResult<BookingDetailDto>> CreateBookingAsync(
        CreateBookingRequest request,
        string renterUserId,
        CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(renterUserId))
            return ServiceResult<BookingDetailDto>.Fail("Yêu cầu đăng nhập để thực hiện đặt xe.", ErrorCodes.Unauthorized);

        if (request.EndDate <= request.StartDate)
            return ServiceResult<BookingDetailDto>.Fail("Ngày trả xe phải sau ngày nhận xe.", ErrorCodes.Validation);

        if (request.StartDate < _clock.UtcNow.AddMinutes(-30))
            return ServiceResult<BookingDetailDto>.Fail("Thời gian nhận xe không thể ở trong quá khứ.", ErrorCodes.Validation);

        // check renter & sanction
        var renter = await _db.Users.FirstOrDefaultAsync(u => u.Id == renterUserId, ct);
        if (renter == null)
            return ServiceResult<BookingDetailDto>.Fail("Không tìm thấy thông tin tài khoản người thuê.", ErrorCodes.NotFound);

        var now = _clock.UtcNow;
        var activeSanction = await _db.AccountSanctions.AsNoTracking()
            .Where(s => s.UserId == renterUserId && s.LiftedAt == null && (s.ExpiresAt == null || s.ExpiresAt > now))
            .OrderByDescending(s => s.IssuedAt)
            .FirstOrDefaultAsync(ct);

        if (activeSanction != null)
        {
            var msg = activeSanction.ExpiresAt.HasValue
                ? $"Tài khoản của bạn đang chịu chế tài tạm khóa đến {activeSanction.ExpiresAt.Value:dd/MM/yyyy HH:mm}. Lý do: {activeSanction.Reason}"
                : $"Tài khoản của bạn đã bị khóa vĩnh viễn do vi phạm quy chế. Lý do: {activeSanction.Reason}";
            return ServiceResult<BookingDetailDto>.Fail(msg, ErrorCodes.Forbidden);
        }

        // check driver license
        var license = await _db.DriverLicenses.AsNoTracking()
            .FirstOrDefaultAsync(dl => dl.UserId == renterUserId, ct);
        if (license == null || string.IsNullOrWhiteSpace(license.LicenseNumber))
        {
            return ServiceResult<BookingDetailDto>.Fail(
                "Tài khoản của bạn chưa xác thực Giấy phép lái xe (GPLX). Vui lòng cập nhật GPLX tại mục Tài khoản trước khi đặt xe.",
                ErrorCodes.Validation);
        }

        if (license.ExpiryDate < DateOnly.FromDateTime(now))
        {
            return ServiceResult<BookingDetailDto>.Fail(
                "Giấy phép lái xe (GPLX) của bạn đã hết hạn. Vui lòng cập nhật GPLX mới để tiếp tục thuê xe.",
                ErrorCodes.Validation);
        }

        var isLicenseVerified = await _db.UserClaims.AsNoTracking()
            .AnyAsync(c => c.UserId == renterUserId && c.ClaimType == AppClaimTypes.DriverLicenseVerified && c.ClaimValue == AppClaimTypes.GrantedValue, ct);
        if (!isLicenseVerified)
        {
            return ServiceResult<BookingDetailDto>.Fail(
                "Giấy phép lái xe (GPLX) của bạn chưa được xác thực hoặc đang chờ kiểm duyệt. Vui lòng liên hệ Quản trị viên hoặc chờ hệ thống hoàn tất thẩm định.",
                ErrorCodes.Validation);
        }

        // find vehicle & listing
        var listing = await _db.VehicleListings
            .Include(l => l.Vehicle)
                .ThenInclude(v => v.Owner)
            .Include(l => l.Images)
            .FirstOrDefaultAsync(l => l.ListingId == request.ListingId, ct);

        if (listing == null)
            return ServiceResult<BookingDetailDto>.Fail("Không tìm thấy thông tin xe cần thuê.", ErrorCodes.NotFound);

        if (listing.Vehicle.OwnerId == renterUserId)
            return ServiceResult<BookingDetailDto>.Fail("Bạn không thể tự đặt thuê xe của chính mình.", ErrorCodes.Validation);

        if (listing.ModerationStatus != ListingModerationStatuses.Public)
            return ServiceResult<BookingDetailDto>.Fail("Tin đăng xe này hiện không được công khai cho thuê.", ErrorCodes.Validation);

        if (listing.Vehicle.Status != VehicleStatuses.Approved)
            return ServiceResult<BookingDetailDto>.Fail("Phương tiện chưa được phê duyệt để cho thuê.", ErrorCodes.Validation);

        // Task 1 - Flaw 2: Ràng buộc Lead Time tối thiểu 2 giờ trước khi nhận xe
        if (request.StartDate < now.AddHours(BusinessRules.MinLeadTimeHours))
        {
            return ServiceResult<BookingDetailDto>.Fail(
                $"Thời gian nhận xe phải cách thời điểm hiện tại tối thiểu {BusinessRules.MinLeadTimeHours} giờ để chủ xe kịp chuẩn bị phương tiện.", ErrorCodes.Validation);
        }

        // check availability (đã bao gồm 2 giờ đệm buffer time)
        var avail = await _availabilityService.CheckAsync(listing.VehicleId, request.StartDate, request.EndDate, null, ct);
        if (!avail.IsAvailable)
            return ServiceResult<BookingDetailDto>.Fail(avail.Message ?? "Xe đã có đơn thuê hoặc bận trong khoảng thời gian này.", ErrorCodes.Conflict);

        // calculate price
        int rentalDays = (int)Math.Round((request.EndDate.Date - request.StartDate.Date).TotalDays) + 1;
        if (rentalDays < 1) rentalDays = 1;

        decimal rentalSubtotal = listing.PricePerDay * rentalDays;
        decimal deliveryFee = string.Equals(request.DeliveryMethod, "delivery", StringComparison.OrdinalIgnoreCase) ? 100_000m : 0m;
        decimal insuranceFee = 50_000m * rentalDays;
        decimal total = rentalSubtotal + deliveryFee + insuranceFee;
        // Thu cọc 25% vào Ký quỹ Sàn Escrow; phần còn lại thanh toán trực tuyến ở cuối chuyến
        decimal depositAmount = Math.Round(total * BusinessRules.DepositRate);

        // create deposit hold
        var hold = new DepositHold
        {
            RenterId = renterUserId,
            ListingId = listing.ListingId,
            StartDate = request.StartDate,
            EndDate = request.EndDate,
            RentalDays = rentalDays,
            PriceLockedTotal = total,
            DepositAmount = depositAmount,
            Status = DepositHoldStatuses.Converted,
            CreatedAt = now
        };
        _db.DepositHolds.Add(hold);
        await _db.SaveChangesAsync(ct);

        // Task 1 - Flaw 2: Hạn phản hồi = Min(now + 24h, StartDate - 1h)
        var maxDeadline = now.AddHours(BusinessRules.ResponseDeadlineHours);
        var pickupCutoff = request.StartDate.AddHours(-1);
        var responseDeadline = pickupCutoff < maxDeadline ? pickupCutoff : maxDeadline;
        if (responseDeadline < now.AddMinutes(30))
        {
            responseDeadline = now.AddMinutes(30);
        }

        // create booking
        var booking = new Booking
        {
            RenterId = renterUserId,
            ListingId = listing.ListingId,
            VehicleId = listing.VehicleId,
            SourceHoldId = hold.HoldId,
            StartDate = request.StartDate,
            EndDate = request.EndDate,
            RentalDays = rentalDays,
            Status = BookingStatuses.Pending,
            PriceLockedTotal = total,
            DepositAmount = depositAmount,
            PricePerDayAtBooking = listing.PricePerDay,
            RentalSubtotal = rentalSubtotal,
            DeliveryFee = deliveryFee,
            InsuranceFee = insuranceFee,
            CreatedAt = now,
            ResponseDeadline = responseDeadline
        };

        _db.Bookings.Add(booking);

        string cardDetailNote = "";
        if (request.PaymentMethod == "card" && request.PaymentCardId.HasValue)
        {
            var card = await _db.PaymentCards.AsNoTracking()
                .FirstOrDefaultAsync(c => c.CardId == request.PaymentCardId.Value && c.UserId == renterUserId, ct);
            if (card != null)
            {
                cardDetailNote = $" (Thẻ {card.CardBrand} {card.CardNumberMasked})";
            }
        }

        // Tạo bản ghi thanh toán & giao dịch đặt cọc 25% vào Ký quỹ Sàn Escrow
        var payment = new Payment
        {
            Booking = booking,
            DepositStatus = DepositStatuses.Held,
            CommissionRate = BusinessRules.DefaultCommissionRate
        };
        _db.Payments.Add(payment);

        var escrowAcc = await EnsureEscrowAccountAsync(ct);
        var renterAcc = await EnsureUserBankAccountAsync(renterUserId, ct);
        if (escrowAcc != null && renterAcc != null)
        {
            var refCode = ReferenceCodes.Deposit(hold.HoldId);
            if (request.PaymentMethod == "card" && request.PaymentCardId.HasValue)
            {
                refCode += $"-CARD-{request.PaymentCardId.Value}";
            }
            _db.MockBankTransactions.Add(new MockBankTransaction
            {
                ReferenceCode = refCode,
                Payment = payment,
                FromAccountId = renterAcc.AccountId,
                ToAccountId = escrowAcc.AccountId,
                TransactionType = MockTransactionTypes.Deposit,
                Amount = depositAmount,
                Status = MockTransactionStatuses.Succeeded,
                CreatedAt = now
            });
        }

        await _db.SaveChangesAsync(ct);

        // Gửi thông báo cho Khách thuê & Chủ xe
        var carTitle = $"{listing.Vehicle.Brand} {listing.Vehicle.Model}";
        await _notificationService.CreateNotificationAsync(
            renterUserId,
            "Đặt xe & Đặt cọc thành công",
            $"Đơn #{booking.BookingId} cho xe {carTitle} ({listing.Vehicle.LicensePlate}) đã được gửi đến chủ xe. Tiền cọc 25% ({depositAmount:N0} đ) đã được ghi nhận{cardDetailNote}; phần còn lại thanh toán ở cuối chuyến.",
            "trip",
            booking.BookingId,
            "/account#trips",
            ct);

        var renterUser = await _db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == renterUserId, ct);
        var renterDisplayName = renterUser?.FullName ?? renterUser?.UserName ?? "Khách thuê";
        await _notificationService.CreateNotificationAsync(
            listing.Vehicle.OwnerId,
            "Yêu cầu thuê xe mới",
            $"Khách {renterDisplayName} vừa gửi yêu cầu thuê xe {carTitle} ({listing.Vehicle.LicensePlate}) từ {booking.StartDate:HH:mm dd/MM} đến {booking.EndDate:HH:mm dd/MM}. Hạn phản hồi: {responseDeadline:HH:mm dd/MM}.",
            "trip",
            booking.BookingId,
            "/owner",
            ct);

        _logger.LogInformation("Đã tạo đơn đặt xe mới #{BookingId} cho xe {VehicleId} từ người dùng {RenterId}",
            booking.BookingId, listing.VehicleId, renterUserId);

        var firstImage = GetFirstImage(listing);
        var coverUrl = VehicleImageResolver.Resolve(firstImage, listing.Vehicle.Brand, listing.Vehicle.Model);

        var detail = new BookingDetailDto
        {
            BookingId = booking.BookingId,
            ListingId = listing.ListingId,
            VehicleId = listing.VehicleId,
            VehicleName = $"{listing.Vehicle.Brand} {listing.Vehicle.Model} {listing.Vehicle.Year}",
            LicensePlate = listing.Vehicle.LicensePlate,
            CoverImageUrl = coverUrl,
            City = listing.City,
            District = listing.District,
            RenterId = renter.Id,
            RenterName = renter.FullName ?? renter.UserName ?? "Khách thuê",
            RenterPhone = renter.PhoneNumber,
            RenterEmail = renter.Email,
            OwnerId = listing.Vehicle.Owner.Id,
            OwnerName = listing.Vehicle.Owner.FullName ?? listing.Vehicle.Owner.UserName ?? "Chủ xe",
            OwnerPhone = listing.Vehicle.Owner.PhoneNumber,
            StartDate = booking.StartDate,
            EndDate = booking.EndDate,
            RentalDays = booking.RentalDays,
            Status = booking.Status,
            PriceLockedTotal = booking.PriceLockedTotal,
            DepositAmount = booking.DepositAmount,
            TotalPaidAmount = booking.DepositAmount,
            PricePerDayAtBooking = booking.PricePerDayAtBooking,
            RentalSubtotal = booking.RentalSubtotal,
            DeliveryFee = booking.DeliveryFee,
            InsuranceFee = booking.InsuranceFee,
            CreatedAt = booking.CreatedAt,
            ResponseDeadline = booking.ResponseDeadline,
            DeliveryMethod = request.DeliveryMethod,
            DeliveryAddress = request.DeliveryAddress
        };

        return ServiceResult<BookingDetailDto>.Success(detail, "Tạo đơn đặt xe và giữ cọc thành công! Chủ xe sẽ phản hồi sớm nhất.");
    }

    public async Task<ServiceResult<List<BookingSummaryDto>>> GetRenterTripsAsync(
        string renterUserId,
        string? statusFilter = null,
        CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(renterUserId))
            return ServiceResult<List<BookingSummaryDto>>.Fail("Yêu cầu đăng nhập.", ErrorCodes.Unauthorized);

        // expire overdue pending
        await AutoExpireBookingsAsync(ct);

        var query = _db.Bookings.AsNoTracking()
            .Where(b => b.RenterId == renterUserId)
            .Include(b => b.Vehicle)
                .ThenInclude(v => v.Owner)
            .Include(b => b.Vehicle)
                .ThenInclude(v => v.Unavailabilities)
            .Include(b => b.Listing)
                .ThenInclude(l => l.Images)
            .Include(b => b.HandoverConfirmations)
            .Include(b => b.Reviews)
            .Include(b => b.Disputes)
            .OrderByDescending(b => b.CreatedAt)
            .AsQueryable();

        if (!string.IsNullOrWhiteSpace(statusFilter))
        {
            var filter = statusFilter.Trim().ToLowerInvariant();
            if (filter == "current" || filter == "ongoing")
            {
                query = query.Where(b => b.Status == BookingStatuses.Pending ||
                                         b.Status == BookingStatuses.Accepted ||
                                         b.Status == BookingStatuses.Ongoing);
            }
            else if (filter == "completed")
            {
                query = query.Where(b => b.Status == BookingStatuses.Completed);
            }
            else if (filter == "cancelled" || filter == "canceled")
            {
                query = query.Where(b => b.Status == BookingStatuses.Cancelled ||
                                         b.Status == BookingStatuses.Rejected ||
                                         b.Status == BookingStatuses.Expired);
            }
            else if (filter == "history" || filter == "past")
            {
                query = query.Where(b => b.Status == BookingStatuses.Completed ||
                                         b.Status == BookingStatuses.Cancelled ||
                                         b.Status == BookingStatuses.Rejected ||
                                         b.Status == BookingStatuses.Expired);
            }
            else
            {
                query = query.Where(b => b.Status.ToLower() == filter);
            }
        }

        var list = await query.ToListAsync(ct);

        var result = list.Select(b =>
        {
            var firstImg = GetFirstImage(b.Listing);
            var coverUrl = VehicleImageResolver.Resolve(firstImg, b.Vehicle.Brand, b.Vehicle.Model);

            return new BookingSummaryDto
            {
                BookingId = b.BookingId,
                VehicleId = b.VehicleId,
                ListingId = b.ListingId,
                VehicleName = $"{b.Vehicle.Brand} {b.Vehicle.Model} {b.Vehicle.Year}",
                CoverImageUrl = coverUrl,
                LicensePlate = b.Vehicle.LicensePlate,
                City = b.Listing?.City,
                District = b.Listing?.District,
                StartDate = b.StartDate,
                EndDate = b.EndDate,
                RentalDays = b.RentalDays,
                Status = b.Status,
                PriceLockedTotal = b.PriceLockedTotal,
                DepositAmount = b.DepositAmount,
                RenterId = b.RenterId,
                RenterName = b.Renter?.FullName ?? "Tôi",
                RenterPhone = b.Renter?.PhoneNumber,
                OwnerId = b.Vehicle.OwnerId,
                OwnerName = b.Vehicle.Owner?.FullName ?? b.Vehicle.Owner?.UserName ?? "Chủ xe",
                OwnerPhone = b.Vehicle.Owner?.PhoneNumber,
                CreatedAt = b.CreatedAt,
                ResponseDeadline = b.ResponseDeadline,
                CompletedAt = b.CompletedAt,
                HasPickupConfirmed = b.HandoverConfirmations.Any(h => h.Type == HandoverTypes.Pickup),
                HasReturnConfirmed = b.HandoverConfirmations.Any(h => h.Type == HandoverTypes.Return),
                HasRenterReturnConfirmed = b.HandoverConfirmations.Any(h => h.Type == HandoverTypes.Return && h.ConfirmedBy == b.RenterId),
                HasOwnerReturnConfirmed = b.HandoverConfirmations.Any(h => h.Type == HandoverTypes.Return && h.ConfirmedBy == b.Vehicle.OwnerId),
                HasReviewed = b.Reviews.Any(r => r.ReviewerId == renterUserId),
                HasDispute = b.Disputes.Any(d => d.Status == DisputeStatuses.Open),
                DisputeStatus = b.Disputes.OrderByDescending(d => d.CreatedAt).FirstOrDefault()?.Status
            };
        }).ToList();

        return ServiceResult<List<BookingSummaryDto>>.Success(result);
    }

    public async Task<ServiceResult<List<BookingSummaryDto>>> GetOwnerBookingRequestsAsync(
        string ownerUserId,
        string? statusFilter = null,
        CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(ownerUserId))
            return ServiceResult<List<BookingSummaryDto>>.Fail("Yêu cầu đăng nhập.", ErrorCodes.Unauthorized);

        // release expired pending
        await AutoExpireBookingsAsync(ct);

        var query = _db.Bookings.AsNoTracking()
            .Where(b => b.Vehicle.OwnerId == ownerUserId)
            .Include(b => b.Renter)
            .Include(b => b.Vehicle)
            .Include(b => b.Listing)
                .ThenInclude(l => l.Images)
            .Include(b => b.HandoverConfirmations)
            .Include(b => b.Reviews)
            .Include(b => b.Disputes)
            .OrderByDescending(b => b.CreatedAt)
            .AsQueryable();

        if (!string.IsNullOrWhiteSpace(statusFilter))
        {
            var filter = statusFilter.Trim().ToLowerInvariant();
            if (filter == "pending")
            {
                query = query.Where(b => b.Status == BookingStatuses.Pending);
            }
            else if (filter == "active" || filter == "current" || filter == "ongoing")
            {
                query = query.Where(b => b.Status == BookingStatuses.Pending ||
                                         b.Status == BookingStatuses.Accepted ||
                                         b.Status == BookingStatuses.Ongoing);
            }
            else if (filter == "completed")
            {
                query = query.Where(b => b.Status == BookingStatuses.Completed);
            }
            else if (filter == "cancelled" || filter == "canceled")
            {
                query = query.Where(b => b.Status == BookingStatuses.Cancelled ||
                                         b.Status == BookingStatuses.Rejected ||
                                         b.Status == BookingStatuses.Expired);
            }
            else if (filter == "history" || filter == "past")
            {
                query = query.Where(b => b.Status == BookingStatuses.Completed ||
                                         b.Status == BookingStatuses.Cancelled ||
                                         b.Status == BookingStatuses.Rejected ||
                                         b.Status == BookingStatuses.Expired);
            }
            else
            {
                query = query.Where(b => b.Status.ToLower() == filter);
            }
        }

        var list = await query.ToListAsync(ct);

        var result = list.Select(b =>
        {
            var firstImg = GetFirstImage(b.Listing);
            var coverUrl = VehicleImageResolver.Resolve(firstImg, b.Vehicle.Brand, b.Vehicle.Model);

            return new BookingSummaryDto
            {
                BookingId = b.BookingId,
                VehicleId = b.VehicleId,
                ListingId = b.ListingId,
                VehicleName = $"{b.Vehicle.Brand} {b.Vehicle.Model} {b.Vehicle.Year}",
                CoverImageUrl = coverUrl,
                LicensePlate = b.Vehicle.LicensePlate,
                City = b.Listing?.City,
                District = b.Listing?.District,
                StartDate = b.StartDate,
                EndDate = b.EndDate,
                RentalDays = b.RentalDays,
                Status = b.Status,
                PriceLockedTotal = b.PriceLockedTotal,
                DepositAmount = b.DepositAmount,
                RenterId = b.RenterId,
                RenterName = b.Renter?.FullName ?? b.Renter?.UserName ?? "Khách thuê",
                RenterPhone = b.Renter?.PhoneNumber,
                OwnerId = b.Vehicle.OwnerId,
                OwnerName = "Tôi",
                OwnerPhone = b.Vehicle.Owner?.PhoneNumber,
                CreatedAt = b.CreatedAt,
                ResponseDeadline = b.ResponseDeadline,
                CompletedAt = b.CompletedAt,
                HasPickupConfirmed = b.HandoverConfirmations.Any(h => h.Type == HandoverTypes.Pickup),
                HasReturnConfirmed = b.HandoverConfirmations.Any(h => h.Type == HandoverTypes.Return),
                HasRenterReturnConfirmed = b.HandoverConfirmations.Any(h => h.Type == HandoverTypes.Return && h.ConfirmedBy == b.RenterId),
                HasOwnerReturnConfirmed = b.HandoverConfirmations.Any(h => h.Type == HandoverTypes.Return && h.ConfirmedBy == b.Vehicle.OwnerId),
                HasReviewed = b.Reviews.Any(r => r.ReviewerId == ownerUserId),
                HasDispute = b.Disputes.Any(d => d.Status == DisputeStatuses.Open),
                DisputeStatus = b.Disputes.OrderByDescending(d => d.CreatedAt).FirstOrDefault()?.Status
            };
        }).ToList();

        return ServiceResult<List<BookingSummaryDto>>.Success(result);
    }

    public async Task<ServiceResult<BookingDetailDto>> GetBookingDetailAsync(
        int bookingId,
        string currentUserId,
        CancellationToken ct = default)
    {
        var booking = await _db.Bookings
            .Include(b => b.Renter)
            .Include(b => b.Vehicle)
                .ThenInclude(v => v.Owner)
            .Include(b => b.Vehicle)
                .ThenInclude(v => v.Unavailabilities)
            .Include(b => b.Listing)
                .ThenInclude(l => l.Images)
            .Include(b => b.HandoverConfirmations)
                .ThenInclude(h => h.Confirmer)
            .Include(b => b.Reviews)
                .ThenInclude(r => r.Reviewer)
            .Include(b => b.Reviews)
                .ThenInclude(r => r.Reviewee)
            .Include(b => b.Disputes)
            .Include(b => b.SourceHold)
            .Include(b => b.Payment)
                .ThenInclude(p => p!.Transactions)
            .FirstOrDefaultAsync(b => b.BookingId == bookingId, ct);

        if (booking == null)
            return ServiceResult<BookingDetailDto>.Fail("Không tìm thấy đơn thuê xe.", ErrorCodes.NotFound);

        if (booking.RenterId != currentUserId && booking.Vehicle.OwnerId != currentUserId)
            return ServiceResult<BookingDetailDto>.Fail("Bạn không có quyền truy cập thông tin đơn thuê này.", ErrorCodes.Forbidden);

        var firstImg = GetFirstImage(booking.Listing);
        var coverUrl = VehicleImageResolver.Resolve(firstImg, booking.Vehicle.Brand, booking.Vehicle.Model);
        var matchesLegacyBasePrice = !booking.PricePerDayAtBooking.HasValue &&
            booking.Listing != null &&
            booking.PriceLockedTotal == booking.Listing.PricePerDay * booking.RentalDays;
        var depositTransaction = booking.Payment?.Transactions
            .Where(transaction => transaction.TransactionType == MockTransactionTypes.Deposit &&
                                  transaction.Status == MockTransactionStatuses.Succeeded)
            .OrderByDescending(transaction => transaction.CreatedAt)
            .FirstOrDefault();
        var totalPaidAmount = booking.Payment?.Transactions
            .Where(t => (t.TransactionType == MockTransactionTypes.Deposit || t.TransactionType == MockTransactionTypes.Remaining) &&
                        t.Status == MockTransactionStatuses.Succeeded)
            .Sum(t => t.Amount) ?? booking.DepositAmount;

        var now = _clock.UtcNow;
        var lockingStatuses = BookingStatuses.Locking.ToArray();
        var bookedRanges = await _db.Bookings
            .AsNoTracking()
            .Where(b => b.VehicleId == booking.VehicleId &&
                        b.BookingId != bookingId &&
                        lockingStatuses.Contains(b.Status) &&
                        b.EndDate >= now)
            .OrderBy(b => b.StartDate)
            .Select(b => new DateRangeDto
            {
                StartDate = b.StartDate,
                EndDate = b.EndDate,
                Reason = "Xe đã có đơn thuê"
            })
            .ToListAsync(ct);

        var dto = new BookingDetailDto
        {
            BookingId = booking.BookingId,
            ListingId = booking.ListingId,
            VehicleId = booking.VehicleId,
            VehicleName = $"{booking.Vehicle.Brand} {booking.Vehicle.Model} {booking.Vehicle.Year}",
            LicensePlate = booking.Vehicle.LicensePlate,
            CoverImageUrl = coverUrl,
            City = booking.Listing?.City,
            District = booking.Listing?.District,
            VehicleStatus = booking.Vehicle.Status,
            ListingModerationStatus = booking.Listing?.ModerationStatus ?? string.Empty,
            IsVehicleAvailableForRent = booking.Vehicle.Status == VehicleStatuses.Approved &&
                                        booking.Listing?.ModerationStatus == ListingModerationStatuses.Public,
            BlockedRanges = booking.Vehicle.Unavailabilities
                .Where(range => range.EndDate >= now)
                .OrderBy(range => range.StartDate)
                .Select(range => new DateRangeDto
                {
                    StartDate = range.StartDate,
                    EndDate = range.EndDate,
                    Reason = range.Reason ?? "Chủ xe khóa lịch"
                }).ToList(),
            BookedRanges = bookedRanges,
            RenterId = booking.RenterId,
            RenterName = booking.Renter?.FullName ?? booking.Renter?.UserName ?? "Khách thuê",
            RenterPhone = booking.Renter?.PhoneNumber,
            RenterEmail = booking.Renter?.Email,
            OwnerId = booking.Vehicle.OwnerId,
            OwnerName = booking.Vehicle.Owner?.FullName ?? booking.Vehicle.Owner?.UserName ?? "Chủ xe",
            OwnerPhone = booking.Vehicle.Owner?.PhoneNumber,
            StartDate = booking.StartDate,
            EndDate = booking.EndDate,
            RentalDays = booking.RentalDays,
            Status = booking.Status,
            PriceLockedTotal = booking.PriceLockedTotal,
            DepositAmount = booking.DepositAmount,
            TotalPaidAmount = totalPaidAmount,
            PricePerDayAtBooking = booking.PricePerDayAtBooking ?? (matchesLegacyBasePrice ? booking.Listing!.PricePerDay : null),
            RentalSubtotal = booking.RentalSubtotal ?? (matchesLegacyBasePrice ? booking.PriceLockedTotal : null),
            DeliveryFee = booking.DeliveryFee ?? (matchesLegacyBasePrice ? 0m : null),
            InsuranceFee = booking.InsuranceFee ?? (matchesLegacyBasePrice ? 0m : null),
            DepositStatus = booking.Payment?.DepositStatus ?? booking.SourceHold?.Status,
            DepositReferenceCode = depositTransaction?.ReferenceCode,
            DepositPaidAt = depositTransaction?.CreatedAt,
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
            HasPickupConfirmed = booking.HandoverConfirmations.Any(h => h.Type == HandoverTypes.Pickup),
            HasReturnConfirmed = booking.HandoverConfirmations.Any(h => h.Type == HandoverTypes.Return),
            HasReviewed = booking.Reviews.Any(r => r.ReviewerId == currentUserId),
            HasDispute = booking.Disputes.Any(d => d.Status == DisputeStatuses.Open),
            DisputeStatus = booking.Disputes.OrderByDescending(d => d.CreatedAt).FirstOrDefault()?.Status,
            Handovers = booking.HandoverConfirmations.Select(h => new HandoverConfirmationDto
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
            Reviews = booking.Reviews
                .Where(r => r.ReviewerId == currentUserId || r.IsPublic || (booking.CompletedAt.HasValue && booking.CompletedAt.Value <= now.AddDays(-7)))
                .Select(r => new ReviewDto
                {
                    ReviewId = r.ReviewId,
                    BookingId = r.BookingId,
                    ReviewerId = r.ReviewerId,
                    ReviewerName = r.Reviewer?.FullName ?? r.Reviewer?.UserName ?? "Thành viên",
                    RevieweeId = r.RevieweeId,
                    RevieweeName = r.Reviewee?.FullName ?? r.Reviewee?.UserName ?? "Thành viên",
                    Rating = r.Rating,
                    Comment = r.Comment,
                    CreatedAt = r.CreatedAt,
                    IsPublic = r.IsPublic || (booking.CompletedAt.HasValue && booking.CompletedAt.Value <= now.AddDays(-7))
                }).ToList()
        };

        return ServiceResult<BookingDetailDto>.Success(dto);
    }

    public async Task<ServiceResult<BookingDetailDto>> AcceptTermsAsync(
        int bookingId,
        string renterUserId,
        CancellationToken ct = default)
    {
        var booking = await _db.Bookings.FirstOrDefaultAsync(b => b.BookingId == bookingId, ct);
        if (booking == null)
            return ServiceResult<BookingDetailDto>.Fail("Không tìm thấy đơn thuê xe.", ErrorCodes.NotFound);

        if (booking.RenterId != renterUserId)
            return ServiceResult<BookingDetailDto>.Fail("Chỉ người thuê của đơn mới có thể xác nhận điều khoản.", ErrorCodes.Forbidden);

        if (booking.Status != BookingStatuses.Pending && booking.Status != BookingStatuses.Accepted)
            return ServiceResult<BookingDetailDto>.Fail("Đơn này không còn ở trạng thái có thể xác nhận điều khoản.", ErrorCodes.InvalidState);

        booking.TermsAcceptedAt ??= _clock.UtcNow;
        await _db.SaveChangesAsync(ct);

        return await GetBookingDetailAsync(bookingId, renterUserId, ct);
    }

    public async Task<ServiceResult<BookingDetailDto>> RespondToBookingAsync(
        int bookingId,
        RespondBookingRequest request,
        string ownerUserId,
        CancellationToken ct = default)
    {
        var booking = await _db.Bookings
            .Include(b => b.Renter)
            .Include(b => b.Vehicle)
                .ThenInclude(v => v.Owner)
            .Include(b => b.Listing)
                .ThenInclude(l => l.Images)
            .Include(b => b.SourceHold)
            .FirstOrDefaultAsync(b => b.BookingId == bookingId, ct);

        if (booking == null)
            return ServiceResult<BookingDetailDto>.Fail("Không tìm thấy đơn thuê xe.", ErrorCodes.NotFound);

        if (booking.Vehicle.OwnerId != ownerUserId)
            return ServiceResult<BookingDetailDto>.Fail("Chỉ chủ xe của phương tiện mới có quyền duyệt đơn này.", ErrorCodes.Forbidden);

        if (booking.Status != BookingStatuses.Pending)
            return ServiceResult<BookingDetailDto>.Fail($"Đơn thuê đang ở trạng thái '{booking.Status}', không thể thao tác duyệt/từ chối.", ErrorCodes.InvalidState);

        var now = _clock.UtcNow;

        // check expire
        if (now > booking.ResponseDeadline)
        {
            booking.Status = BookingStatuses.Expired;
            if (booking.SourceHold != null)
            {
                booking.SourceHold.Status = DepositHoldStatuses.Cancelled;
            }
            await _db.SaveChangesAsync(ct);
            return ServiceResult<BookingDetailDto>.Fail("Đơn thuê đã hết thời hạn phản hồi quy định (24 giờ).", ErrorCodes.Expired);
        }

        if (request.Accept)
        {
            // re-check conflict
            var avail = await _availabilityService.CheckAsync(booking.VehicleId, booking.StartDate, booking.EndDate, booking.BookingId, ct);
            if (!avail.IsAvailable)
            {
                return ServiceResult<BookingDetailDto>.Fail("Không thể chấp nhận đơn do xe đã bị trùng lịch với đơn khác.", ErrorCodes.Conflict);
            }

            booking.Status = BookingStatuses.Accepted;
            booking.AcceptedAt = now;
            booking.RespondedAt = now;
            _logger.LogInformation("Chủ xe {OwnerId} đã CHẤP NHẬN đơn #{BookingId}", ownerUserId, bookingId);
        }
        else
        {
            booking.Status = BookingStatuses.Rejected;
            booking.RespondedAt = now;
            booking.RejectReason = string.IsNullOrWhiteSpace(request.Reason)
                ? "Chủ xe bận lịch hoặc không thể phục vụ chuyến đi này."
                : request.Reason.Trim();

            // Task 1 - Flaw 5: Ghi nhận Payment hoàn cọc 100% & tạo giao dịch hoàn tiền tự động cho khách
            if (booking.SourceHold != null)
            {
                booking.SourceHold.Status = DepositHoldStatuses.Cancelled;
            }

            var payment = await _db.Payments.FirstOrDefaultAsync(p => p.BookingId == bookingId, ct);
            if (payment == null)
            {
                payment = new Payment
                {
                    BookingId = bookingId,
                    DepositStatus = DepositStatuses.Refunded,
                    RevenueRecordedAt = now
                };
                _db.Payments.Add(payment);
            }
            else
            {
                payment.DepositStatus = DepositStatuses.Refunded;
            }

            var escrowAcc = await _db.MockBankAccounts.FirstOrDefaultAsync(a => a.AccountNumber == "ESCROW-0001", ct);
            var renterAcc = await _db.MockBankAccounts.FirstOrDefaultAsync(a => a.UserId == booking.RenterId, ct);
            if (escrowAcc != null && renterAcc != null)
            {
                _db.MockBankTransactions.Add(new MockBankTransaction
                {
                    ReferenceCode = ReferenceCodes.Refund(bookingId),
                    Payment = payment,
                    FromAccountId = escrowAcc.AccountId,
                    ToAccountId = renterAcc.AccountId,
                    TransactionType = MockTransactionTypes.Refund,
                    Amount = booking.DepositAmount,
                    Status = MockTransactionStatuses.Succeeded,
                    CreatedAt = now
                });
            }

            _logger.LogInformation("Chủ xe {OwnerId} đã TỪ CHỐI đơn #{BookingId}. Lý do: {Reason}", ownerUserId, bookingId, booking.RejectReason);
        }

        if (request.Accept)
        {
            await _notificationService.CreateNotificationAsync(
                booking.RenterId,
                "Chủ xe đã duyệt yêu cầu!",
                $"Chủ xe {booking.Vehicle.Owner?.FullName ?? booking.Vehicle.Owner?.UserName ?? "Chủ xe"} đã phê duyệt đơn #{booking.BookingId} ({booking.Vehicle.Brand} {booking.Vehicle.Model}). Thời gian nhận xe: {booking.StartDate:HH:mm dd/MM}.",
                "trip",
                booking.BookingId,
                "/account#trips",
                ct);
        }
        else
        {
            await _notificationService.CreateNotificationAsync(
                booking.RenterId,
                "Chủ xe từ chối đơn thuê",
                $"Chủ xe đã từ chối đơn #{booking.BookingId} ({booking.Vehicle.Brand} {booking.Vehicle.Model}). Lý do: {booking.RejectReason}. Tiền cọc ({booking.DepositAmount:N0} đ) đã được hoàn trả lại cho bạn.",
                "trip",
                booking.BookingId,
                "/account#trips",
                ct);
        }

        await _db.SaveChangesAsync(ct);

        return await GetBookingDetailAsync(bookingId, ownerUserId, ct);
    }

    public async Task<ServiceResult<BookingDetailDto>> CancelBookingAsync(
        int bookingId,
        CancelBookingRequest request,
        string currentUserId,
        CancellationToken ct = default)
    {
        var booking = await _db.Bookings
            .Include(b => b.Renter)
            .Include(b => b.Vehicle)
                .ThenInclude(v => v.Owner)
            .Include(b => b.Listing)
                .ThenInclude(l => l.Images)
            .Include(b => b.SourceHold)
            .FirstOrDefaultAsync(b => b.BookingId == bookingId, ct);

        if (booking == null)
            return ServiceResult<BookingDetailDto>.Fail("Không tìm thấy đơn thuê xe.", ErrorCodes.NotFound);

        bool isRenter = booking.RenterId == currentUserId;
        bool isOwner = booking.Vehicle.OwnerId == currentUserId;

        if (!isRenter && !isOwner)
            return ServiceResult<BookingDetailDto>.Fail("Bạn không có quyền hủy đơn thuê này.", ErrorCodes.Forbidden);

        if (booking.Status != BookingStatuses.Pending && booking.Status != BookingStatuses.Accepted)
            return ServiceResult<BookingDetailDto>.Fail($"Không thể hủy đơn thuê ở trạng thái '{booking.Status}'.", ErrorCodes.InvalidState);

        var now = _clock.UtcNow;

        if (now >= booking.StartDate && booking.Status == BookingStatuses.Accepted)
            return ServiceResult<BookingDetailDto>.Fail("Không thể hủy đơn thuê khi đã đến hoặc quá thời gian nhận xe.", ErrorCodes.InvalidState);

        var previousStatus = booking.Status;
        booking.Status = BookingStatuses.Cancelled;
        booking.CancelledAt = now;
        booking.CancelledBy = currentUserId;
        booking.CancelReason = !string.IsNullOrWhiteSpace(request.Reason)
            ? request.Reason.Trim()
            : (isRenter ? "Khách thuê chủ động hủy đơn" : "Chủ xe chủ động hủy đơn đã duyệt");

        // release hold
        if (booking.SourceHold != null)
        {
            booking.SourceHold.Status = DepositHoldStatuses.Cancelled;
        }

        // Cập nhật trạng thái tiền cọc & phạt vi phạm theo SRS mục 4.3 & Quy định xử lý phạt:
        var payment = await _db.Payments.FirstOrDefaultAsync(p => p.BookingId == bookingId, ct);
        if (payment == null)
        {
            payment = new Payment { BookingId = bookingId };
            _db.Payments.Add(payment);
        }

        var escrowAccount = await _db.MockBankAccounts.FirstOrDefaultAsync(a => a.AccountNumber == "ESCROW-0001", ct);
        var renterAccount = await _db.MockBankAccounts.FirstOrDefaultAsync(a => a.UserId == booking.RenterId, ct);
        var ownerAccount = await _db.MockBankAccounts.FirstOrDefaultAsync(a => a.UserId == booking.Vehicle.OwnerId, ct);

        if (previousStatus == BookingStatuses.Pending)
        {
            // Renter hủy khi đơn chờ duyệt -> Hoàn trả toàn bộ 100% tiền cọc
            payment.DepositStatus = DepositStatuses.Refunded;
            if (escrowAccount != null && renterAccount != null)
            {
                _db.MockBankTransactions.Add(new MockBankTransaction
                {
                    ReferenceCode = ReferenceCodes.Refund(bookingId),
                    Payment = payment,
                    FromAccountId = escrowAccount.AccountId,
                    ToAccountId = renterAccount.AccountId,
                    TransactionType = MockTransactionTypes.Refund,
                    Amount = booking.DepositAmount,
                    Status = MockTransactionStatuses.Succeeded,
                    CreatedAt = now
                });
            }
        }
        else if (previousStatus == BookingStatuses.Accepted)
        {
            if (isRenter)
            {
                // Renter tự hủy sau khi đã duyệt nhưng trước giờ nhận xe -> Mất cọc (Forfeited), cọc chuyển cho Owner trừ hoa hồng 5%
                decimal commissionRate = BusinessRules.DefaultCommissionRate;
                decimal commissionAmount = Math.Round(booking.DepositAmount * commissionRate);
                payment.DepositStatus = DepositStatuses.Forfeited;
                payment.CommissionRate = commissionRate;
                payment.CommissionAmount = commissionAmount;
                payment.RevenueRecordedAt = now;

                decimal ownerPayout = booking.DepositAmount - commissionAmount;

                if (escrowAccount != null && ownerAccount != null)
                {
                    _db.MockBankTransactions.Add(new MockBankTransaction
                    {
                        ReferenceCode = ReferenceCodes.Settle(bookingId),
                        Payment = payment,
                        FromAccountId = escrowAccount.AccountId,
                        ToAccountId = ownerAccount.AccountId,
                        TransactionType = MockTransactionTypes.Transfer,
                        Amount = ownerPayout,
                        Status = MockTransactionStatuses.Succeeded,
                        CreatedAt = now
                    });
                }
            }
            else if (isOwner)
            {
                // Owner tự hủy đơn đã duyệt -> Hoàn cọc 100% cho khách + Phạt chủ xe 8% giá trị đơn thuê
                decimal penaltyAmount = Math.Round(booking.PriceLockedTotal * BusinessRules.OwnerCancelPenaltyRate);
                payment.DepositStatus = DepositStatuses.Refunded;
                payment.PenaltyAmount = penaltyAmount;

                if (escrowAccount != null && renterAccount != null)
                {
                    _db.MockBankTransactions.Add(new MockBankTransaction
                    {
                        ReferenceCode = ReferenceCodes.Refund(bookingId),
                        Payment = payment,
                        FromAccountId = escrowAccount.AccountId,
                        ToAccountId = renterAccount.AccountId,
                        TransactionType = MockTransactionTypes.Refund,
                        Amount = booking.DepositAmount,
                        Status = MockTransactionStatuses.Succeeded,
                        CreatedAt = now
                    });
                }
            }
        }

        _logger.LogInformation("Đơn #{BookingId} đã bị HỦY bởi {UserId} (isRenter: {IsRenter}). Lý do: {Reason}",
            bookingId, currentUserId, isRenter, booking.CancelReason);

        if (isRenter)
        {
            await _notificationService.CreateNotificationAsync(
                booking.Vehicle.OwnerId,
                "Khách thuê đã hủy đơn",
                $"Khách thuê đã hủy đơn #{booking.BookingId} cho xe {booking.Vehicle.Brand} {booking.Vehicle.Model}. Lý do: {booking.CancelReason}.",
                "trip",
                booking.BookingId,
                "/owner",
                ct);
        }
        else if (isOwner)
        {
            await _notificationService.CreateNotificationAsync(
                booking.RenterId,
                "Chủ xe đã hủy đơn thuê",
                $"Chủ xe đã hủy đơn #{booking.BookingId} ({booking.Vehicle.Brand} {booking.Vehicle.Model}). Lý do: {booking.CancelReason}. Tiền cọc ({booking.DepositAmount:N0} đ) đã được hoàn lại cho bạn.",
                "trip",
                booking.BookingId,
                "/account#trips",
                ct);
        }

        await _db.SaveChangesAsync(ct);

        return await GetBookingDetailAsync(bookingId, currentUserId, ct);
    }

    public async Task<ServiceResult<BookingDetailDto>> ExtendBookingAsync(
        int bookingId,
        ExtendBookingRequest request,
        string currentUserId,
        CancellationToken ct = default)
    {
        var booking = await _db.Bookings
            .Include(b => b.Vehicle)
                .ThenInclude(v => v.Owner)
            .Include(b => b.Listing)
            .FirstOrDefaultAsync(b => b.BookingId == bookingId, ct);

        if (booking == null)
            return ServiceResult<BookingDetailDto>.Fail("Không tìm thấy đơn thuê xe.", ErrorCodes.NotFound);

        bool isRenter = booking.RenterId == currentUserId;
        bool isOwner = booking.Vehicle.OwnerId == currentUserId;
        if (!isRenter && !isOwner)
            return ServiceResult<BookingDetailDto>.Fail("Bạn không có quyền gia hạn đơn thuê này.", ErrorCodes.Forbidden);

        if (booking.Status != BookingStatuses.Accepted && booking.Status != BookingStatuses.Ongoing)
            return ServiceResult<BookingDetailDto>.Fail("Chỉ có thể thuê thêm ngày khi đơn đã được duyệt hoặc đang trong chuyến.", ErrorCodes.InvalidState);

        var newEndUtc = request.NewEndDate.Kind == DateTimeKind.Utc
            ? request.NewEndDate
            : request.NewEndDate.ToUniversalTime();

        if (newEndUtc <= booking.EndDate)
            return ServiceResult<BookingDetailDto>.Fail("Thời gian trả xe mới phải sau thời gian trả xe hiện tại.", ErrorCodes.Validation);

        // Kiểm tra lịch khoảng mở rộng [booking.EndDate, newEndUtc] — bỏ qua khoảng đệm 2h và không áp penalty
        var blockedByOwner = await _db.VehicleUnavailabilities.AsNoTracking()
            .AnyAsync(u => u.VehicleId == booking.VehicleId && u.StartDate < newEndUtc && u.EndDate > booking.EndDate, ct);
        if (blockedByOwner)
            return ServiceResult<BookingDetailDto>.Fail("Chủ xe đã khóa lịch trong khoảng thời gian muốn thuê thêm.", ErrorCodes.Conflict);

        var lockingStatuses = BookingStatuses.Locking.ToArray();
        var alreadyBooked = await _db.Bookings.AsNoTracking()
            .AnyAsync(b => b.VehicleId == booking.VehicleId
                        && b.BookingId != bookingId
                        && lockingStatuses.Contains(b.Status)
                        && b.StartDate < newEndUtc
                        && b.EndDate > booking.EndDate, ct);
        if (alreadyBooked)
            return ServiceResult<BookingDetailDto>.Fail("Xe đã có đơn thuê khác trong khoảng thời gian muốn thuê thêm.", ErrorCodes.Conflict);

        int newTotalDays = Math.Max(1, (int)Math.Ceiling((newEndUtc - booking.StartDate).TotalHours / 24.0));
        int extraDays = Math.Max(0, newTotalDays - booking.RentalDays);
        decimal dailyRate = booking.PricePerDayAtBooking ?? booking.Listing?.PricePerDay ?? 0m;
        decimal extraRental = extraDays * dailyRate;
        decimal extraInsurance = extraDays * 50_000m;
        decimal extraAmount = extraRental + extraInsurance;

        booking.EndDate = newEndUtc;
        booking.RentalDays = newTotalDays;
        booking.RentalSubtotal = (booking.RentalSubtotal ?? booking.PriceLockedTotal) + extraRental;
        booking.InsuranceFee = (booking.InsuranceFee ?? 0m) + extraInsurance;
        booking.PriceLockedTotal += extraAmount;
        // Không tăng DepositAmount — phần thuê thêm (tiền thuê + bảo hiểm) chỉ thanh toán ở cuối chuyến

        var targetUserId = isRenter ? booking.Vehicle.OwnerId : booking.RenterId;
        var actorLabel = isRenter ? "Khách thuê" : "Chủ xe";
        await _notificationService.CreateNotificationAsync(
            targetUserId,
            "Đơn thuê đã được gia hạn ngày",
            $"{actorLabel} đã gia hạn đơn #{booking.BookingId} ({booking.Vehicle.Brand} {booking.Vehicle.Model}) đến {newEndUtc.ToLocalTime():HH:mm dd/MM/yyyy}. Phụ thu thuê thêm ({extraAmount:N0} đ) sẽ thanh toán ở cuối chuyến.",
            "trip",
            booking.BookingId,
            $"/booking/{booking.BookingId}",
            ct);

        await _db.SaveChangesAsync(ct);

        return await GetBookingDetailAsync(bookingId, currentUserId, ct);
    }

    public async Task<ServiceResult<BookingDetailDto>> ConfirmPickupAsync(
        int bookingId,
        ConfirmHandoverRequest request,
        string currentUserId,
        CancellationToken ct = default)
    {
        var booking = await _db.Bookings
            .Include(b => b.Renter)
            .Include(b => b.Vehicle)
                .ThenInclude(v => v.Owner)
            .Include(b => b.Listing)
                .ThenInclude(l => l.Images)
            .Include(b => b.HandoverConfirmations)
                .ThenInclude(h => h.Confirmer)
            .Include(b => b.SourceHold)
            .FirstOrDefaultAsync(b => b.BookingId == bookingId, ct);

        if (booking == null)
            return ServiceResult<BookingDetailDto>.Fail("Không tìm thấy đơn thuê xe.", ErrorCodes.NotFound);

        bool isRenter = booking.RenterId == currentUserId;
        bool isOwner = booking.Vehicle.OwnerId == currentUserId;

        if (!isRenter && !isOwner)
            return ServiceResult<BookingDetailDto>.Fail("Bạn không có quyền thực hiện bàn giao cho đơn thuê này.", ErrorCodes.Forbidden);

        if (booking.Status != BookingStatuses.Accepted && booking.Status != BookingStatuses.Ongoing)
            return ServiceResult<BookingDetailDto>.Fail($"Đơn thuê đang ở trạng thái '{booking.Status}', chỉ có thể bàn giao xe khi đơn đã được chủ xe duyệt (Accepted).", ErrorCodes.InvalidState);

        var now = _clock.UtcNow;

        // save handover
        var existingConf = booking.HandoverConfirmations.FirstOrDefault(h => h.Type == HandoverTypes.Pickup && h.ConfirmedBy == currentUserId);
        if (existingConf == null)
        {
            var conf = new HandoverConfirmation
            {
                BookingId = bookingId,
                Type = HandoverTypes.Pickup,
                ConfirmedBy = currentUserId,
                ConfirmedAt = now,
                Odometer = request.Odometer,
                FuelLevel = request.FuelLevel,
                Notes = request.Notes?.Trim(),
                RemainingPaymentMethod = request.RemainingPaymentMethod
            };
            _db.HandoverConfirmations.Add(conf);
        }
        else
        {
            existingConf.Odometer = request.Odometer ?? existingConf.Odometer;
            existingConf.FuelLevel = request.FuelLevel ?? existingConf.FuelLevel;
            existingConf.Notes = request.Notes?.Trim() ?? existingConf.Notes;
            existingConf.RemainingPaymentMethod = request.RemainingPaymentMethod ?? existingConf.RemainingPaymentMethod;
        }

        // set ongoing
        if (booking.Status == BookingStatuses.Accepted)
        {
            booking.Status = BookingStatuses.Ongoing;
            _logger.LogInformation("Đơn thuê #{BookingId} đã chuyển sang trạng thái ONGOING bởi {UserId}", bookingId, currentUserId);
        }

        if (isOwner)
        {
            await _notificationService.CreateNotificationAsync(
                booking.RenterId,
                "Chủ xe đã bàn giao xe",
                $"Chủ xe đã ký xác nhận bàn giao xe {booking.Vehicle.Brand} {booking.Vehicle.Model} (#{booking.BookingId}). Chúc bạn có một hành trình an toàn và thuận lợi!",
                "trip",
                booking.BookingId,
                "/account#trips",
                ct);
        }
        else if (isRenter)
        {
            await _notificationService.CreateNotificationAsync(
                booking.Vehicle.OwnerId,
                "Khách xác nhận nhận xe",
                $"Khách thuê đã ký nhận bàn giao xe #{booking.BookingId} ({booking.Vehicle.Brand} {booking.Vehicle.Model}). Chuyến đi chính thức bắt đầu.",
                "trip",
                booking.BookingId,
                "/owner",
                ct);
        }

        await _db.SaveChangesAsync(ct);

        return await GetBookingDetailAsync(bookingId, currentUserId, ct);
    }

    public async Task<ServiceResult<BookingDetailDto>> ConfirmReturnAsync(
        int bookingId,
        ConfirmHandoverRequest request,
        string currentUserId,
        CancellationToken ct = default)
    {
        var booking = await _db.Bookings
            .Include(b => b.Renter)
            .Include(b => b.Vehicle)
                .ThenInclude(v => v.Owner)
            .Include(b => b.Listing)
                .ThenInclude(l => l.Images)
            .Include(b => b.HandoverConfirmations)
                .ThenInclude(h => h.Confirmer)
            .Include(b => b.Disputes)
            .Include(b => b.SourceHold)
            .FirstOrDefaultAsync(b => b.BookingId == bookingId, ct);

        if (booking == null)
            return ServiceResult<BookingDetailDto>.Fail("Không tìm thấy đơn thuê xe.", ErrorCodes.NotFound);

        bool isRenter = booking.RenterId == currentUserId;
        bool isOwner = booking.Vehicle.OwnerId == currentUserId;

        if (!isRenter && !isOwner)
            return ServiceResult<BookingDetailDto>.Fail("Bạn không có quyền thực hiện trả xe cho đơn thuê này.", ErrorCodes.Forbidden);

        if (booking.Status != BookingStatuses.Ongoing && booking.Status != BookingStatuses.Completed)
            return ServiceResult<BookingDetailDto>.Fail($"Đơn thuê đang ở trạng thái '{booking.Status}', chỉ có thể trả xe khi đơn đang trong chuyến (Ongoing).", ErrorCodes.InvalidState);

        var now = _clock.UtcNow;

        // save handover
        var existingConf = booking.HandoverConfirmations.FirstOrDefault(h => h.Type == HandoverTypes.Return && h.ConfirmedBy == currentUserId);
        if (existingConf == null)
        {
            var conf = new HandoverConfirmation
            {
                BookingId = bookingId,
                Type = HandoverTypes.Return,
                ConfirmedBy = currentUserId,
                ConfirmedAt = now,
                Odometer = request.Odometer,
                FuelLevel = request.FuelLevel,
                Notes = request.Notes?.Trim(),
                RemainingPaymentMethod = request.RemainingPaymentMethod
            };
            _db.HandoverConfirmations.Add(conf);
        }
        else
        {
            existingConf.Odometer = request.Odometer ?? existingConf.Odometer;
            existingConf.FuelLevel = request.FuelLevel ?? existingConf.FuelLevel;
            existingConf.Notes = request.Notes?.Trim() ?? existingConf.Notes;
            existingConf.RemainingPaymentMethod = request.RemainingPaymentMethod ?? existingConf.RemainingPaymentMethod;
        }

        // Quy trình nghiệm thu trả xe:
        // - Khi Khách thuê (Renter) xác nhận: Ghi nhận biên bản trả xe của khách, đơn vẫn giữ Ongoing để Chủ xe kiểm tra thực tế xe.
        // - Khi Chủ xe (Owner) xác nhận nghiệm thu: Kiểm tra tranh chấp, nếu xe ổn thỏa thì mới chuyển sang Completed & giải phóng cọc.
        bool shouldComplete = isOwner;

        if (shouldComplete && booking.Status == BookingStatuses.Ongoing)
        {
            // check open dispute
            bool hasOpenDisputes = booking.Disputes.Any(d => d.Status == DisputeStatuses.Open);
            if (hasOpenDisputes)
            {
                return ServiceResult<BookingDetailDto>.Fail("Đơn thuê đang có khiếu nại/tranh chấp chưa được giải quyết. Không thể hoàn tất chuyến đi.", ErrorCodes.Conflict);
            }

            var payment = await _db.Payments
                .Include(p => p.Transactions)
                .FirstOrDefaultAsync(p => p.BookingId == bookingId, ct);

            decimal totalPaidToEscrow = payment?.Transactions
                .Where(t => (t.TransactionType == MockTransactionTypes.Deposit || t.TransactionType == MockTransactionTypes.Remaining) &&
                            t.Status == MockTransactionStatuses.Succeeded)
                .Sum(t => t.Amount) ?? booking.DepositAmount;
            if (totalPaidToEscrow < booking.PriceLockedTotal)
            {
                decimal remainingDue = booking.PriceLockedTotal - totalPaidToEscrow;
                return ServiceResult<BookingDetailDto>.Fail(
                    $"Khách thuê chưa thanh toán phần tiền còn lại cuối chuyến ({remainingDue:N0} đ). Vui lòng yêu cầu khách thanh toán trước khi nghiệm thu hoàn tất.",
                    ErrorCodes.InvalidState);
            }

            booking.Status = BookingStatuses.Completed;
            booking.CompletedAt = now;

            // settle payment & refund deposit
            if (booking.SourceHold != null)
            {
                booking.SourceHold.Status = DepositHoldStatuses.Converted;
            }

            // Task 1 - Flaw 4: Khi hoàn tất, toàn bộ tiền thuê trong Escrow được giải ngân quyết toán cho Chủ xe (Transferred)
            decimal commissionRate = BusinessRules.DefaultCommissionRate;
            decimal commissionAmount = Math.Round(booking.PriceLockedTotal * commissionRate);
            decimal netOwnerPayout = booking.PriceLockedTotal - commissionAmount;

            if (payment == null)
            {
                payment = new Payment
                {
                    BookingId = bookingId,
                    DepositStatus = DepositStatuses.Transferred,
                    CommissionRate = commissionRate,
                    CommissionAmount = commissionAmount,
                    RevenueRecordedAt = now
                };
                _db.Payments.Add(payment);
            }
            else
            {
                payment.DepositStatus = DepositStatuses.Transferred;
                payment.CommissionRate = commissionRate;
                payment.CommissionAmount = commissionAmount;
                payment.RevenueRecordedAt = now;
            }

            // Giải ngân tiền thuê (95%) từ Escrow về tài khoản ngân hàng của Chủ xe
            var escrowAcc = await _db.MockBankAccounts.FirstOrDefaultAsync(a => a.AccountNumber == "ESCROW-0001", ct);
            var ownerAcc = await _db.MockBankAccounts.FirstOrDefaultAsync(a => a.UserId == booking.Vehicle.OwnerId, ct);
            if (escrowAcc != null && ownerAcc != null)
            {
                _db.MockBankTransactions.Add(new MockBankTransaction
                {
                    ReferenceCode = ReferenceCodes.Settle(bookingId),
                    Payment = payment,
                    FromAccountId = escrowAcc.AccountId,
                    ToAccountId = ownerAcc.AccountId,
                    TransactionType = MockTransactionTypes.Transfer,
                    Amount = netOwnerPayout,
                    Status = MockTransactionStatuses.Succeeded,
                    CreatedAt = now
                });
            }

            _logger.LogInformation("Chủ xe {OwnerId} đã nghiệm thu và hoàn tất Đơn thuê #{BookingId}. Doanh thu: {Total}, Hoa hồng: {Commission}",
                currentUserId, bookingId, booking.PriceLockedTotal, commissionAmount);

            // Thông báo cho Chủ xe & Khách thuê khi chuyến hoàn tất
            await _notificationService.CreateNotificationAsync(
                booking.Vehicle.OwnerId,
                "Chuyến đi hoàn tất & Quyết toán",
                $"Đơn thuê #{booking.BookingId} ({booking.Vehicle.Brand} {booking.Vehicle.Model}) đã hoàn tất. Doanh thu {netOwnerPayout:N0} đ (sau khi trừ 5% hoa hồng sàn) đã được chuyển về tài khoản của bạn.",
                "trip",
                booking.BookingId,
                "/owner",
                ct);

            await _notificationService.CreateNotificationAsync(
                booking.RenterId,
                "Hoàn tất chuyến đi",
                $"Chuyến đi #{booking.BookingId} ({booking.Vehicle.Brand} {booking.Vehicle.Model}) đã hoàn tất tốt đẹp. Cảm ơn bạn đã lựa chọn AZU Car! Hãy dành chút thời gian đánh giá trải nghiệm nhé.",
                "trip",
                booking.BookingId,
                "/account#trips",
                ct);
        }
        else if (isRenter)
        {
            await _notificationService.CreateNotificationAsync(
                booking.Vehicle.OwnerId,
                "Khách gửi biên bản trả xe",
                $"Khách thuê đã gửi biên bản trả xe cho đơn #{booking.BookingId} ({booking.Vehicle.Brand} {booking.Vehicle.Model}). Vui lòng kiểm tra xe thực tế và xác nhận hoàn tất.",
                "trip",
                booking.BookingId,
                "/owner",
                ct);

            _logger.LogInformation("Khách thuê {RenterId} đã gửi biên bản trả xe cho Đơn thuê #{BookingId}. Đang chờ Chủ xe nghiệm thu xe.",
                currentUserId, bookingId);
        }

        await _db.SaveChangesAsync(ct);

        return await GetBookingDetailAsync(bookingId, currentUserId, ct);
    }

    public async Task<ServiceResult<BookingDetailDto>> PayRemainingAsync(
        int bookingId,
        PayRemainingRequest request,
        string renterUserId,
        CancellationToken ct = default)
    {
        var booking = await _db.Bookings
            .Include(b => b.Vehicle)
            .Include(b => b.Payment)
                .ThenInclude(p => p!.Transactions)
            .FirstOrDefaultAsync(b => b.BookingId == bookingId, ct);

        if (booking == null)
            return ServiceResult<BookingDetailDto>.Fail("Không tìm thấy đơn thuê xe.", ErrorCodes.NotFound);

        if (booking.RenterId != renterUserId)
            return ServiceResult<BookingDetailDto>.Fail("Chỉ khách thuê của đơn mới có quyền thanh toán phần còn lại.", ErrorCodes.Forbidden);

        if (booking.Status != BookingStatuses.Ongoing)
            return ServiceResult<BookingDetailDto>.Fail("Thanh toán phần còn lại chỉ áp dụng khi chuyến đi đang diễn ra.", ErrorCodes.InvalidState);

        var payment = booking.Payment;
        if (payment == null)
        {
            payment = new Payment
            {
                BookingId = bookingId,
                DepositStatus = DepositStatuses.Held,
                CommissionRate = BusinessRules.DefaultCommissionRate
            };
            _db.Payments.Add(payment);
        }

        decimal totalPaid = payment.Transactions
            .Where(t => (t.TransactionType == MockTransactionTypes.Deposit || t.TransactionType == MockTransactionTypes.Remaining) &&
                        t.Status == MockTransactionStatuses.Succeeded)
            .Sum(t => t.Amount);

        decimal remaining = booking.PriceLockedTotal - totalPaid;
        if (remaining <= 0)
            return await GetBookingDetailAsync(bookingId, renterUserId, ct);

        var now = _clock.UtcNow;
        var renterAcc = await EnsureUserBankAccountAsync(renterUserId, ct);
        var escrowAcc = await EnsureEscrowAccountAsync(ct);
        if (renterAcc != null && escrowAcc != null)
        {
            _db.MockBankTransactions.Add(new MockBankTransaction
            {
                ReferenceCode = $"REMAINING-{bookingId}-{now:yyyyMMddHHmmss}",
                Payment = payment,
                FromAccountId = renterAcc.AccountId,
                ToAccountId = escrowAcc.AccountId,
                TransactionType = MockTransactionTypes.Remaining,
                Amount = remaining,
                Status = MockTransactionStatuses.Succeeded,
                CreatedAt = now
            });
        }

        await _notificationService.CreateNotificationAsync(
            booking.Vehicle.OwnerId,
            "Khách đã thanh toán phần tiền còn lại",
            $"Khách thuê đơn #{booking.BookingId} ({booking.Vehicle.Brand} {booking.Vehicle.Model}) đã thanh toán đủ {remaining:N0} đ phần còn lại qua sàn. Bạn có thể kiểm tra xe và xác nhận hoàn tất.",
            "trip",
            booking.BookingId,
            "/owner",
            ct);

        await _db.SaveChangesAsync(ct);

        _logger.LogInformation("Khách thuê {RenterId} đã thanh toán phần còn lại {Amount} cho Đơn thuê #{BookingId}",
            renterUserId, remaining, bookingId);

        return await GetBookingDetailAsync(bookingId, renterUserId, ct);
    }

    public async Task<ServiceResult<ReviewDto>> SubmitReviewAsync(
        CreateReviewRequest request,
        string currentUserId,
        CancellationToken ct = default)
    {
        if (request.Rating < 1 || request.Rating > 5)
            return ServiceResult<ReviewDto>.Fail("Số sao đánh giá phải từ 1 đến 5.", ErrorCodes.Validation);

        var booking = await _db.Bookings
            .Include(b => b.Vehicle)
            .FirstOrDefaultAsync(b => b.BookingId == request.BookingId, ct);

        if (booking == null)
            return ServiceResult<ReviewDto>.Fail("Không tìm thấy đơn thuê xe.", ErrorCodes.NotFound);

        if (booking.Status != BookingStatuses.Completed)
            return ServiceResult<ReviewDto>.Fail("Chỉ có thể đánh giá sau khi chuyến đi đã hoàn tất.", ErrorCodes.InvalidState);

        bool isRenter = booking.RenterId == currentUserId;
        bool isOwner = booking.Vehicle.OwnerId == currentUserId;

        if (!isRenter && !isOwner)
            return ServiceResult<ReviewDto>.Fail("Bạn không có quyền đánh giá đơn thuê này.", ErrorCodes.Forbidden);

        // check reviewed
        var existing = await _db.Reviews.FirstOrDefaultAsync(r => r.BookingId == request.BookingId && r.ReviewerId == currentUserId, ct);
        if (existing != null)
            return ServiceResult<ReviewDto>.Fail("Bạn đã gửi đánh giá cho chuyến đi này rồi.", ErrorCodes.Conflict);

        string revieweeId = isRenter ? booking.Vehicle.OwnerId : booking.RenterId;
        var now = _clock.UtcNow;

        // double-blind review check
        var otherReview = await _db.Reviews.FirstOrDefaultAsync(r => r.BookingId == request.BookingId && r.ReviewerId == revieweeId, ct);
        bool past7Days = booking.CompletedAt.HasValue && (now - booking.CompletedAt.Value).TotalDays >= 7;
        bool makePublic = otherReview != null || past7Days;

        if (otherReview != null && !otherReview.IsPublic)
        {
            otherReview.IsPublic = true;
        }

        var review = new Review
        {
            BookingId = request.BookingId,
            ReviewerId = currentUserId,
            RevieweeId = revieweeId,
            Rating = request.Rating,
            Comment = string.IsNullOrWhiteSpace(request.Comment) ? "Dịch vụ rất tốt!" : request.Comment.Trim(),
            CreatedAt = now,
            IsPublic = makePublic
        };

        _db.Reviews.Add(review);
        await _db.SaveChangesAsync(ct);

        var reviewer = await _db.Users.FindAsync(new object[] { currentUserId }, ct);
        var reviewee = await _db.Users.FindAsync(new object[] { revieweeId }, ct);

        var dto = new ReviewDto
        {
            ReviewId = review.ReviewId,
            BookingId = review.BookingId,
            ReviewerId = review.ReviewerId,
            ReviewerName = reviewer?.FullName ?? reviewer?.UserName ?? "Thành viên",
            RevieweeId = review.RevieweeId,
            RevieweeName = reviewee?.FullName ?? reviewee?.UserName ?? "Thành viên",
            Rating = review.Rating,
            Comment = review.Comment,
            CreatedAt = review.CreatedAt,
            IsPublic = review.IsPublic
        };

        var message = makePublic
            ? "Cảm ơn bạn đã gửi đánh giá! Đánh giá đã được công khai."
            : "Cảm ơn bạn đã gửi đánh giá! Đánh giá sẽ được công khai khi đối tác hoàn tất đánh giá hoặc sau 7 ngày.";

        return ServiceResult<ReviewDto>.Success(dto, message);
    }

    public async Task<ServiceResult<bool>> ReportReviewAsync(
        int reviewId,
        CarRental.Models.DTOs.Reviews.ReportReviewRequest request,
        string currentUserId,
        CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(currentUserId))
            return ServiceResult<bool>.Fail("Yêu cầu đăng nhập.", ErrorCodes.Unauthorized);

        var review = await _db.Reviews.FirstOrDefaultAsync(r => r.ReviewId == reviewId, ct);
        if (review == null)
            return ServiceResult<bool>.Fail("Không tìm thấy đánh giá.", ErrorCodes.NotFound);

        if (review.IsReported)
            return ServiceResult<bool>.Fail("Đánh giá này đã được báo cáo và đang chờ Quản trị viên xử lý.", ErrorCodes.Conflict);

        var now = _clock.UtcNow;
        review.IsReported = true;
        review.ReportReason = request.Reason.Trim();
        review.ReportedByUserId = currentUserId;
        review.ReportedAt = now;

        await _db.SaveChangesAsync(ct);
        _logger.LogInformation("Người dùng {UserId} báo cáo đánh giá #{ReviewId}: {Reason}", currentUserId, reviewId, request.Reason);

        return ServiceResult<bool>.Success(true, "Báo cáo đánh giá đã được gửi thành công đến Quản trị viên để kiểm duyệt.");
    }

    // create dispute
    public async Task<ServiceResult<bool>> CreateDisputeAsync(
        int bookingId,
        CreateDisputeRequest request,
        string currentUserId,
        CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(request.Description) || request.Description.Trim().Length < 10)
            return ServiceResult<bool>.Fail("Vui lòng cung cấp mô tả chi tiết sự cố (tối thiểu 10 ký tự).", ErrorCodes.Validation);

        var booking = await _db.Bookings
            .Include(b => b.Vehicle)
            .Include(b => b.Disputes)
            .FirstOrDefaultAsync(b => b.BookingId == bookingId, ct);

        if (booking == null)
            return ServiceResult<bool>.Fail("Không tìm thấy thông tin đơn thuê xe.", ErrorCodes.NotFound);

        bool isRenter = booking.RenterId == currentUserId;
        bool isOwner = booking.Vehicle.OwnerId == currentUserId;

        if (!isRenter && !isOwner)
            return ServiceResult<bool>.Fail("Bạn không có quyền gửi khiếu nại cho đơn thuê này.", ErrorCodes.Forbidden);

        var now = _clock.UtcNow;

        // Cho phép gửi khiếu nại khi chuyến đang diễn ra, trong lúc bàn giao trả xe hoặc trong vòng 48 giờ sau khi hoàn tất chuyến
        bool canDispute = booking.Status == BookingStatuses.Ongoing ||
            (booking.Status == BookingStatuses.Completed && (!booking.CompletedAt.HasValue || now - booking.CompletedAt.Value <= TimeSpan.FromHours(48)));

        if (!canDispute)
            return ServiceResult<bool>.Fail("Chỉ có thể gửi khiếu nại khi chuyến đi đang diễn ra, trong lúc bàn giao trả xe hoặc trong vòng 48 giờ sau khi hoàn tất chuyến.", ErrorCodes.InvalidState);

        // check existing open dispute
        if (booking.Disputes.Any(d => d.Status == DisputeStatuses.Open))
            return ServiceResult<bool>.Fail("Đơn thuê này đang có khiếu nại đang chờ xử lý.", ErrorCodes.Conflict);

        var evidence = string.IsNullOrWhiteSpace(request.EvidenceImage)
            ? "https://images.unsplash.com/photo-1590362891991-f776e747a588?auto=format&fit=crop&q=80&w=800"
            : request.EvidenceImage.Trim();

        var dispute = new Dispute
        {
            BookingId = bookingId,
            RaisedBy = currentUserId,
            Category = !string.IsNullOrWhiteSpace(request.Category) ? request.Category.Trim() : "Other",
            ProposedAmount = request.ProposedAmount > 0 ? request.ProposedAmount : null,
            Description = request.Description.Trim(),
            EvidenceImage = evidence,
            Status = DisputeStatuses.Open,
            CreatedAt = now
        };

        _db.Disputes.Add(dispute);
        await _db.SaveChangesAsync(ct);

        _logger.LogInformation("Người dùng {UserId} gửi khiếu nại cho đơn thuê #{BookingId}", currentUserId, bookingId);

        return ServiceResult<bool>.Success(true, "Khiếu nại của bạn đã được gửi thành công đến Quản trị viên để thụ lý.");
    }

    public async Task<ServiceResult<OwnerRevenueSummaryDto>> GetOwnerRevenueAsync(
        string ownerUserId,
        CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(ownerUserId))
            return ServiceResult<OwnerRevenueSummaryDto>.Fail("Yêu cầu đăng nhập.", ErrorCodes.Unauthorized);

        var bookings = await _db.Bookings.AsNoTracking()
            .Include(b => b.Vehicle)
            .Include(b => b.Renter)
            .Include(b => b.Payment)
            .Where(b => b.Vehicle.OwnerId == ownerUserId && b.Status == BookingStatuses.Completed)
            .OrderByDescending(b => b.CompletedAt)
            .ToListAsync(ct);

        decimal rate = BusinessRules.DefaultCommissionRate;
        var tripItems = bookings.Select(b =>
        {
            decimal comm = b.Payment?.CommissionAmount ?? Math.Round(b.PriceLockedTotal * rate);
            decimal net = b.PriceLockedTotal - comm;

            return new OwnerRevenueTripItemDto
            {
                BookingId = b.BookingId,
                VehicleName = $"{b.Vehicle.Brand} {b.Vehicle.Model} {b.Vehicle.Year}",
                LicensePlate = b.Vehicle.LicensePlate,
                RenterName = b.Renter?.FullName ?? b.Renter?.UserName ?? "Khách thuê",
                StartDate = b.StartDate,
                EndDate = b.EndDate,
                RentalDays = b.RentalDays,
                TotalAmount = b.PriceLockedTotal,
                CommissionAmount = comm,
                NetEarning = net,
                CompletedAt = b.CompletedAt
            };
        }).ToList();

        decimal totalRevenue = tripItems.Sum(t => t.TotalAmount);
        decimal totalCommission = tripItems.Sum(t => t.CommissionAmount);
        decimal netTotal = totalRevenue - totalCommission;

        var result = new OwnerRevenueSummaryDto
        {
            TotalCompletedTrips = tripItems.Count,
            GrossRentalRevenue = totalRevenue,
            TotalCommissionPaid = totalCommission,
            NetEarnings = netTotal,
            CommissionRate = rate,
            Trips = tripItems
        };

        return ServiceResult<OwnerRevenueSummaryDto>.Success(result);
    }

    public async Task<ServiceResult<int>> AutoExpireBookingsAsync(CancellationToken ct = default)
    {
        var now = _clock.UtcNow;
        var expiredBookings = await _db.Bookings
            .Include(b => b.SourceHold)
            .Where(b => b.Status == BookingStatuses.Pending && b.ResponseDeadline < now)
            .ToListAsync(ct);

        if (expiredBookings.Count == 0)
            return ServiceResult<int>.Success(0);

        var escrowAcc = await _db.MockBankAccounts.FirstOrDefaultAsync(a => a.AccountNumber == "ESCROW-0001", ct);

        foreach (var b in expiredBookings)
        {
            b.Status = BookingStatuses.Expired;
            if (b.SourceHold != null)
            {
                b.SourceHold.Status = DepositHoldStatuses.Cancelled;
            }

            // Task 1 - Flaw 5: Tự động hoàn tiền cọc 100% khi đơn hết hạn
            var payment = await _db.Payments.FirstOrDefaultAsync(p => p.BookingId == b.BookingId, ct);
            if (payment == null)
            {
                payment = new Payment
                {
                    BookingId = b.BookingId,
                    DepositStatus = DepositStatuses.Refunded,
                    RevenueRecordedAt = now
                };
                _db.Payments.Add(payment);
            }
            else
            {
                payment.DepositStatus = DepositStatuses.Refunded;
            }

            var renterAcc = await EnsureUserBankAccountAsync(b.RenterId, ct);
            if (escrowAcc != null && renterAcc != null)
            {
                _db.MockBankTransactions.Add(new MockBankTransaction
                {
                    ReferenceCode = ReferenceCodes.Refund(b.BookingId),
                    Payment = payment,
                    FromAccountId = escrowAcc.AccountId,
                    ToAccountId = renterAcc.AccountId,
                    TransactionType = MockTransactionTypes.Refund,
                    Amount = b.DepositAmount,
                    Status = MockTransactionStatuses.Succeeded,
                    CreatedAt = now
                });
            }

            await _notificationService.CreateNotificationAsync(
                b.RenterId,
                "Đơn đặt xe đã hết hạn",
                $"Chủ xe không phản hồi trong thời hạn quy định cho đơn #{b.BookingId}. Hệ thống đã tự động hủy đơn và hoàn trả 100% tiền cọc ({b.DepositAmount:N0} đ) về tài khoản của bạn.",
                "trip",
                b.BookingId,
                "/account#trips",
                ct);
        }

        await _db.SaveChangesAsync(ct);
        _logger.LogInformation("Đã tự động chuyển {Count} đơn thuê quá hạn phản hồi sang Expired.", expiredBookings.Count);

        return ServiceResult<int>.Success(expiredBookings.Count);
    }

    private async Task<MockBankAccount?> EnsureEscrowAccountAsync(CancellationToken ct)
    {
        var escrowAcc = await _db.MockBankAccounts.FirstOrDefaultAsync(a => a.AccountNumber == "ESCROW-0001", ct);
        if (escrowAcc != null) return escrowAcc;

        escrowAcc = new MockBankAccount
        {
            UserId = null,
            AccountType = MockAccountTypes.PlatformEscrow,
            AccountNumber = "ESCROW-0001",
            Status = MockAccountStatuses.Active,
            CreatedAt = _clock.UtcNow
        };
        _db.MockBankAccounts.Add(escrowAcc);
        await _db.SaveChangesAsync(ct);
        return escrowAcc;
    }

    private async Task<MockBankAccount> EnsureUserBankAccountAsync(string userId, CancellationToken ct)
    {
        var acc = await _db.MockBankAccounts.FirstOrDefaultAsync(a => a.UserId == userId, ct);
        if (acc != null) return acc;

        acc = new MockBankAccount
        {
            UserId = userId,
            AccountType = MockAccountTypes.User,
            AccountNumber = $"MOCK-{Guid.NewGuid().ToString("N")[..10].ToUpperInvariant()}",
            Status = MockAccountStatuses.Active,
            CreatedAt = _clock.UtcNow
        };
        _db.MockBankAccounts.Add(acc);
        await _db.SaveChangesAsync(ct);
        return acc;
    }
}
