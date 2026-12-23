using System.Diagnostics;
using Microsoft.AspNetCore.Mvc;
using CarRental.Web.Models;
using CarRental.Models.Constants;

namespace CarRental.Web.Controllers;

public class HomeController : Controller
{
    public IActionResult Index()
    {
        return View();
    }

    public IActionResult About() => View();

    public IActionResult Find() => View();

    public IActionResult Owner() => View("BecomeOwner");

    public IActionResult BecomeOwner()
    {
        if (User.IsInRole(RoleNames.Owner))
        {
            return Redirect("/owner");
        }
        return View();
    }

    public IActionResult CarRegisterMode() => View();

    public IActionResult Account() => View();

    public IActionResult BookingDetail(int id)
    {
        ViewData["BookingId"] = id;
        return View();
    }

    public IActionResult MyTrips() => RedirectPermanent("/account#trips");

    public IActionResult Support() => View();

    public IActionResult Chatbot() => View();

    [HttpGet("/privacy")]
    public IActionResult Privacy() => View();

    [HttpGet("/guide")]
    public IActionResult Guide() => View();

    [ResponseCache(Duration = 0, Location = ResponseCacheLocation.None, NoStore = true)]
    public IActionResult Error()
    {
        return View(new ErrorViewModel { RequestId = Activity.Current?.Id ?? HttpContext.TraceIdentifier });
    }
}
