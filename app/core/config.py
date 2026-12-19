from pydantic_settings import BaseSettings

class Settings(BaseSettings):
                        
    DATABASE_URL: str
    SECRET_KEY: str
    #GEMINI_API_KEY: str
    ALGORITHM: str
    ACCESS_TOKEN_EXPIRE_MINUTES: int
    REDIS_HOST: str = "localhost"
    RESEND_API_KEY: str
    
    class Config:
        env_file = ".env"

settings = Settings()