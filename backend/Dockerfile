FROM mcr.microsoft.com/dotnet/sdk:9.0 AS build
WORKDIR /src

COPY ["src/ShopSmart.Api/ShopSmart.Api.csproj", "src/ShopSmart.Api/"]
COPY ["src/ShopSmart.Application/ShopSmart.Application.csproj", "src/ShopSmart.Application/"]
COPY ["src/ShopSmart.Domain/ShopSmart.Domain.csproj", "src/ShopSmart.Domain/"]
COPY ["src/ShopSmart.Infrastructure/ShopSmart.Infrastructure.csproj", "src/ShopSmart.Infrastructure/"]
RUN dotnet restore "src/ShopSmart.Api/ShopSmart.Api.csproj"

COPY . .
WORKDIR "/src/src/ShopSmart.Api"
RUN dotnet publish "ShopSmart.Api.csproj" -c Release -o /app/publish /p:UseAppHost=false

FROM mcr.microsoft.com/dotnet/aspnet:9.0 AS final
WORKDIR /app
COPY --from=build /app/publish .
ENV ASPNETCORE_URLS=http://0.0.0.0:8080
EXPOSE 8080
CMD ["sh", "-c", "ASPNETCORE_URLS=http://0.0.0.0:${PORT:-8080} dotnet ShopSmart.Api.dll"]
