<?php

namespace App\Services\Library;

use RuntimeException;
use Throwable;

class CodeAnalysisFailed extends RuntimeException
{
    public function __construct(?Throwable $previous = null)
    {
        parent::__construct('El servicio de análisis de código no pudo completar la solicitud.', 0, $previous);
    }
}
