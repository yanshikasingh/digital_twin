<?php
namespace App\Controllers;

/**
 * src/Controllers/AIController.php
 *
 * Handles AI Predictions, Recommendations, Anomalies, Feature Store & Snapshots.
 */
class AIController {
    private $pdo;

    public function __construct($pdo) {
        $this->pdo = $pdo;
    }

    public function listAIPredictions() {
        try {
            $stmt = $this->pdo->query("SELECT * FROM ai_predictions ORDER BY generated_at DESC LIMIT 100");
            $predictions = $stmt->fetchAll();
            echo json_encode(['status' => 'success', 'data' => $predictions]);
        } catch (\Exception $e) {
            http_response_code(500);
            echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
        }
    }

    public function listAIRecommendations() {
        try {
            $stmt = $this->pdo->query("SELECT * FROM optimization_recommendations ORDER BY priority DESC");
            $recommendations = $stmt->fetchAll();
            echo json_encode(['status' => 'success', 'data' => $recommendations]);
        } catch (\Exception $e) {
            http_response_code(500);
            echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
        }
    }

    public function listAIAnomalies() {
        try {
            $stmt = $this->pdo->query("SELECT * FROM anomaly_events ORDER BY detected_at DESC LIMIT 100");
            $anomalies = $stmt->fetchAll();
            echo json_encode(['status' => 'success', 'data' => $anomalies]);
        } catch (\Exception $e) {
            http_response_code(500);
            echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
        }
    }

    public function listAIModels() {
        try {
            $stmt = $this->pdo->query("SELECT m.*, mon.accuracy as live_accuracy, mon.drift 
                                 FROM prediction_models m 
                                 LEFT JOIN model_monitoring mon ON m.id = mon.model_id 
                                 ORDER BY m.model_name ASC");
            $models = $stmt->fetchAll();
            echo json_encode(['status' => 'success', 'data' => $models]);
        } catch (\Exception $e) {
            http_response_code(500);
            echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
        }
    }
}
