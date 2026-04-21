package org.example.exceptions;

public class ProjectNameAlreadyExistException extends RuntimeException {
    public ProjectNameAlreadyExistException(String projectName) {
        super("ProjectName '" + projectName + "' already exists");
    }
}