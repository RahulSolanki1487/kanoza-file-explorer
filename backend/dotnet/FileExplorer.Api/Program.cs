using System.Text.Json.Serialization;
using FileExplorer.Api;
using FileExplorer.Api.Storage;
using Microsoft.Extensions.Options;

var builder = WebApplication.CreateBuilder(args);
builder.Services.Configure<StorageOptions>(builder.Configuration.GetSection("Storage"));
builder.Services.AddSingleton<IStorageProvider>(sp => StorageRegistration.Create(sp.GetRequiredService<IOptions<StorageOptions>>().Value));
// Web defaults give camelCase; omit null members so the JSON matches the TypeScript FileItem.
builder.Services.ConfigureHttpJsonOptions(o => o.SerializerOptions.DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull);
builder.Services.AddCors(c => c.AddDefaultPolicy(p =>
    p.WithOrigins(builder.Configuration.GetSection("Storage:CorsOrigins").Get<string[]>() ?? new StorageOptions().CorsOrigins)
     .WithMethods("GET").AllowAnyHeader()));

var app = builder.Build();
app.UseCors();
app.Use(async (ctx, next) =>
{
    try { await next(); }
    catch (InvalidPathException e) { ctx.Response.StatusCode = 400; await ctx.Response.WriteAsJsonAsync(new ErrorBody(e.Message)); }
    catch (NotFoundException e) { ctx.Response.StatusCode = 404; await ctx.Response.WriteAsJsonAsync(new ErrorBody(e.Message)); }
});
app.MapFileEndpoints();
app.Run();

public partial class Program;
