using System.ComponentModel.DataAnnotations;

namespace CarRental.Models.DTOs.Auth;

public class RegisterOwnerProfileRequest
{
    [Required(ErrorMessage = "Vui lòng nhập số CCCD/CMND.")]
    [RegularExpression(@"^\d{9,12}$", ErrorMessage = "Số CCCD/CMND phải gồm 9 đến 12 chữ số.")]
    public string CccdNumber { get; set; } = string.Empty;

    [Required(ErrorMessage = "Vui lòng tải ảnh mặt trước CCCD.")]
    public string CccdImageFront { get; set; } = string.Empty;

    [Required(ErrorMessage = "Vui lòng tải ảnh mặt sau CCCD.")]
    public string CccdImageBack { get; set; } = string.Empty;
}
