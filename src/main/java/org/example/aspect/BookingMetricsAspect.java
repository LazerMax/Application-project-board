package org.example.aspect;

import lombok.RequiredArgsConstructor;
import org.aspectj.lang.ProceedingJoinPoint;
import org.aspectj.lang.annotation.Around;
import org.aspectj.lang.annotation.Aspect;
import org.aspectj.lang.annotation.Pointcut;
import org.example.services.MetricsService;
import org.springframework.stereotype.Component;

@Aspect
@Component
@RequiredArgsConstructor
public class BookingMetricsAspect {

    private final MetricsService metricsService;

    @Pointcut("execution(* org.example.services.BookingService.bookProject(..))")
    public void bookProjectMethod() {}

    @Pointcut("execution(* org.example.services.BookingService.acceptBookingInvitation(..))")
    public void acceptBookingMethod() {}

    @Around("bookProjectMethod()")
    public Object measureBookingTime(ProceedingJoinPoint joinPoint) throws Throwable {
        long startTime = System.currentTimeMillis();

        metricsService.incrementBookingInitiated();

        try {
            Object result = joinPoint.proceed();
            long endTime = System.currentTimeMillis();
            metricsService.recordBookingProcessTime(endTime - startTime);
            return result;
        } catch (Throwable throwable) {
            throw throwable;
        }
    }

    @Around("acceptBookingMethod()")
    public Object measureAcceptBooking(ProceedingJoinPoint joinPoint) throws Throwable {
        metricsService.incrementBookingConfirmed();
        return joinPoint.proceed();
    }
}