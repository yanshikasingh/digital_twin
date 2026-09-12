<?php
/**
 * routes/inbound.php
 * RESTful API route handler for WMS Inbound system.
 */

use App\Controllers\InboundController;

return function (PDO $pdo, string $resource, ?string $id, string $method, ?string $action = null) {
    if ($resource !== 'inbound') {
        return false;
    }

    $controller = new InboundController($pdo);

    if ($method === 'GET') {
        if ($id === 'overview') {
            $controller->getOverview();
            return true;
        }
        if ($id === 'asns') {
            $controller->listASNs();
            return true;
        }
        if ($id === 'gates') {
            $controller->listGateArrivals();
            return true;
        }
        if ($id === 'docks') {
            $controller->listDockStatuses();
            return true;
        }
        if ($id === 'putaway' && $action === 'recommendations') {
            $controller->listPutawayRecommendations();
            return true;
        }
        if ($id === 'grns') {
            $controller->listGRNs();
            return true;
        }
        if ($id === 'exceptions') {
            $controller->listExceptions();
            return true;
        }
        if ($id === 'events') {
            $controller->listEvents();
            return true;
        }
        if ($id === 'documents') {
            $controller->listDocuments();
            return true;
        }
    }

    if ($method === 'POST') {
        if ($id === 'asns') {
            $controller->createASN();
            return true;
        }
        if ($id === 'gates' && $action === 'arrive') {
            $controller->registerGateArrival();
            return true;
        }
        if ($id === 'receiving' && $action === 'scan') {
            $controller->submitReceiving();
            return true;
        }
        if ($id === 'quality' && $action === 'submit') {
            $controller->submitQualityCheck();
            return true;
        }
        if ($id === 'putaway' && $action === 'complete') {
            $controller->completePutaway();
            return true;
        }
        if ($id === 'exceptions' && $action === 'resolve') {
            $controller->resolveException();
            return true;
        }
        if ($id === 'grns' && $action === 'finalize') {
            $controller->finalizeGRN();
            return true;
        }
    }

    return false;
};
