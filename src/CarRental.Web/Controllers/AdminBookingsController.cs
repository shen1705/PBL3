using System.Threading;
using System.Threading.Tasks;
using CarRental.Models.Constants;
using CarRental.Models.DTOs.Admin;
using CarRental.Services.Admin;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CarRental.Web.Controllers;

[ApiController]
[Route("api/admin/bookings")]
[Authorize(Roles = RoleNames.AdminOrStaff)]
public class AdminBookingsController : ControllerBase
{
    private readonly IAdminBookingService _adminBookingService;

    public AdminBookingsController(IAdminBookingService adminBookingService)
    {
        _adminBookingService = adminBookingService;
    }

    [HttpGet("metrics")]
    public async Task<IActionResult> GetMetrics(CancellationToken ct)
    {
        var result = await _adminBookingService.GetBookingMetricsAsync(ct);
        return Ok(result);
    }

    [HttpGet]
    public async Task<IActionResult> GetBookings([FromQuery] AdminBookingFilterDto filter, CancellationToken ct)
    {
        var result = await _adminBookingService.GetBookingsAsync(filter, ct);
        return Ok(result);
    }

    [HttpGet("{id:int}")]
    public async Task<IActionResult> GetBookingById(int id, CancellationToken ct)
    {
        var result = await _adminBookingService.GetBookingByIdAsync(id, ct);
        if (!result.IsSuccess)
        {
            if (result.ErrorCode == ErrorCodes.NotFound)
                return NotFound(result);

            return BadRequest(result);
        }

        return Ok(result);
    }
}
