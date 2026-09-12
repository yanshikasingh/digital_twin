-- schema_phase7.sql
-- Phase 7: AI Intelligence, Predictive Analytics & Decision Support Platform Tables

CREATE TABLE IF NOT EXISTS prediction_models (
    id VARCHAR(50) PRIMARY KEY,
    model_name VARCHAR(100) NOT NULL,
    version VARCHAR(50) NOT NULL,
    training_date DATETIME NOT NULL,
    accuracy DECIMAL(5,2) NOT NULL,
    status VARCHAR(50) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS ai_predictions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    prediction_type VARCHAR(100) NOT NULL,
    entity_type VARCHAR(50) NOT NULL,
    entity_id VARCHAR(50) NOT NULL,
    predicted_value TEXT NOT NULL,
    confidence DECIMAL(5,2) NOT NULL,
    generated_at DATETIME NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS optimization_recommendations (
    id VARCHAR(50) PRIMARY KEY,
    recommendation_type VARCHAR(100) NOT NULL,
    priority VARCHAR(50) NOT NULL,
    description TEXT NOT NULL,
    expected_benefit VARCHAR(100) NOT NULL,
    status VARCHAR(50) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS anomaly_events (
    id INT AUTO_INCREMENT PRIMARY KEY,
    entity_type VARCHAR(50) NOT NULL,
    entity_id VARCHAR(50) NOT NULL,
    anomaly_type VARCHAR(100) NOT NULL,
    severity VARCHAR(50) NOT NULL,
    detected_at DATETIME NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS forecasting_history (
    id INT AUTO_INCREMENT PRIMARY KEY,
    sku VARCHAR(50) NOT NULL,
    forecast_date DATE NOT NULL,
    predicted_quantity INT NOT NULL,
    actual_quantity INT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS decision_logs (
    id INT AUTO_INCREMENT PRIMARY KEY,
    decision VARCHAR(100) NOT NULL,
    reason TEXT NOT NULL,
    confidence DECIMAL(5,2) NOT NULL,
    accepted TINYINT(1) NOT NULL,
    executed_at DATETIME NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS feature_store (
    feature_id INT AUTO_INCREMENT PRIMARY KEY,
    entity VARCHAR(100) NOT NULL,
    feature_name VARCHAR(100) NOT NULL,
    feature_value DOUBLE NOT NULL,
    generated_at DATETIME NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS model_monitoring (
    model_id VARCHAR(50) PRIMARY KEY,
    accuracy DECIMAL(5,2) NOT NULL,
    drift VARCHAR(50) NOT NULL,
    precision_score DECIMAL(5,2) NOT NULL,
    recall_score DECIMAL(5,2) NOT NULL,
    last_checked DATETIME NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS recommendation_feedback (
    recommendation_id VARCHAR(50) PRIMARY KEY,
    accepted TINYINT(1) NOT NULL,
    rating INT NOT NULL,
    reason TEXT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS simulation_snapshots (
    snapshot_id VARCHAR(50) PRIMARY KEY,
    scenario VARCHAR(100) NOT NULL,
    state_json LONGTEXT NOT NULL,
    created_at DATETIME NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS ai_goal_profiles (
    goal VARCHAR(50) PRIMARY KEY,
    weights TEXT NOT NULL,
    constraints TEXT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
