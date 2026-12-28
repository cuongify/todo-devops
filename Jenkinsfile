pipeline {
    agent any
    triggers { githubPush() }
    options { disableConcurrentBuilds() }
    environment {
        DOCKERHUB = credentials('dockerhub')
        VPS_HOST  = '47.131.38.53'
        TAG       = "${env.BUILD_NUMBER}"
    }

    stages { 
        stage('Docker login') {
            steps {
                sh 'echo $DOCKERHUB_PSW | docker login -u $DOCKERHUB_USR --password-stdin' 
            }
        }
        stage('Build and Push backend') {
            when { anyOf { changeset 'backend/**'; triggeredBy 'UserIdCause'}}
            steps {
                sh '''
                  docker build -t $DOCKERHUB_USR/todo-backend:latest -t $DOCKERHUB_USR/todo-backend:jenkins-$TAG ./backend
                  docker push --all-tags $DOCKERHUB_USR/todo-backend
                '''
            }
        }
        stage('Build and Push frontend') {
            when { anyOf { changeset 'frontend/**'; triggeredBy 'UserIdCause'}}
            steps {
                sh '''
                  docker build -t $DOCKERHUB_USR/todo-frontend:latest -t $DOCKERHUB_USR/todo-frontend:jenkins-$TAG ./frontend
                  docker push --all-tags $DOCKERHUB_USR/todo-frontend
                '''
            }
        }
        stage('Deploy to VPS') {
            steps{
                sshagent(credentials: ['vps-ssh']) {
                    sh '''
                      ssh -o StrictHostKeyChecking=no ubuntu@$VPS_HOST \
                        "cd ~/todo-devops && \
                        git pull origin main && \
                        docker compose pull backend frontend && \
                        docker compose up -d --no-build && \
                        docker image prune -f"
                    '''
                }
            }
        }
    }
    post { 
        always {sh 'docker logout || true'}
        success {echo 'Done'}
        failure {echo 'Pipeline error - view console output'}
    }
}