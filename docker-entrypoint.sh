#!/bin/bash
set -e

# Configure Apache Port for Cloud Providers (Render, Railway, Fly.io, Heroku)
PORT="${PORT:-80}"
sed -i "s/Listen 80/Listen ${PORT}/g" /etc/apache2/ports.conf
sed -i "s/<VirtualHost \*:80>/<VirtualHost \*:${PORT}>/g" /etc/apache2/sites-available/000-default.conf

echo "🚀 OmniStock Digital Twin starting on port ${PORT}..."

# Try to run database migrations & real products seeder if DB connection is provided
if [ -n "$DATABASE_URL" ] || [ -n "$DB_HOST" ]; then
    echo "📦 Checking database connection and initializing schemas..."
    php -r "
        try {
            require_once '/var/www/html/config/db.php';
            echo \"✅ Database connected successfully!\n\";
            
            // Run Master Migrations & Seeders if tables not present
            if (file_exists('/var/www/html/database/seed_real_products.php')) {
                echo \"🌱 Seeding 70+ real warehouse products & master inventory...\n\";
                include '/var/www/html/database/seed_real_products.php';
            }
        } catch (Exception \$e) {
            echo \"⚠️ Database init notice: \" . \$e->getMessage() . \"\n\";
        }
    " || true
fi

exec "$@"
