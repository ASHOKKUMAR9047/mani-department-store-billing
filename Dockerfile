FROM mcr.microsoft.com/dotnet/sdk:9.0 AS build
WORKDIR /src

COPY ["backend/src/ShopSmart.Api/ShopSmart.Api.csproj", "backend/src/ShopSmart.Api/"]
COPY ["backend/src/ShopSmart.Application/ShopSmart.Application.csproj", "backend/src/ShopSmart.Application/"]
COPY ["backend/src/ShopSmart.Domain/ShopSmart.Domain.csproj", "backend/src/ShopSmart.Domain/"]
COPY ["backend/src/ShopSmart.Infrastructure/ShopSmart.Infrastructure.csproj", "backend/src/ShopSmart.Infrastructure/"]
RUN dotnet restore "backend/src/ShopSmart.Api/ShopSmart.Api.csproj"

COPY backend/ backend/
WORKDIR "/src/backend/src/ShopSmart.Api"
RUN dotnet publish "ShopSmart.Api.csproj" -c Release -o /app/publish /p:UseAppHost=false

FROM mcr.microsoft.com/dotnet/aspnet:9.0 AS final
WORKDIR /app
COPY --from=build /app/publish .
ENV ASPNETCORE_URLS=http://0.0.0.0:8080
EXPOSE 8080
CMD ["sh", "-c", "ASPNETCORE_URLS=http://0.0.0.0:${PORT:-8080} dotnet ShopSmart.Api.dll"]
