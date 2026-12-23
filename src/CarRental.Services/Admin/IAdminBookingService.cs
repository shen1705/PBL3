using System.Threading;
using System.Threading.Tasks;
using CarRental.Models.Common;
using CarRental.Models.DTOs;
using CarRental.Models.DTOs.Admin;

namespace CarRental.Services.Admin;

public interface IAdminBookingService
{
    Task<ServiceResult<AdminBookingMetricsDto>> GetBookingMetricsAsync(CancellationToken ct = default);
    Task<ServiceResult<PagedResult<AdminBookingListItemDto>>> GetBookingsAsync(AdminBookingFilterDto filter, CancellationToken ct = default);
    Task<ServiceResult<AdminBookingDetailDto>> GetBookingByIdAsync(int bookingId, CancellationToken ct = default);
}
